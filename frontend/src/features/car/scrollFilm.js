import { filmFps, filmFrames, mediaFrameForPose, poseFrameAtTime } from './studioStageConfig';

// Scroll selects a pose. On release, let the decoder run through the next poses
// in presentation order instead of repeatedly seeking for progressively smaller steps.
export function createScrollFilm(video) {
  let input = null;
  let target = 0;
  let anchorInput = 0;
  let anchorPose = 0;
  let direction = 1;
  let lastInputTime = 0;
  let speed = 1;
  let canCoast = false;
  let startPose = 0;
  let distance = 0;
  let started = 0;
  let attempt = 0;
  let mode = 'scrub';
  let travelStart = 0;
  let playRequested = false;

  function changeMode(next) {
    mode = next;
    video.dataset.motion = next;
    video.dispatchEvent(new Event('filmphase'));
  }

  function stopPlayback() {
    attempt++;
    video.pause();
    video.playbackRate = 1;
    if (mode === 'coast') {
      anchorInput = input;
      anchorPose = Math.min(filmFrames, Math.max(0, poseFrameAtTime(video.currentTime)));
    }
  }

  function rest() {
    stopPlayback();
    changeMode('hold');
  }

  function remap(frame) {
    if (frame <= 0 || frame >= filmFrames || !anchorInput || anchorInput >= filmFrames) return frame;
    // Resume from the pose actually shown, while both ends still land exactly.
    const delta = frame - anchorInput;
    const lead = anchorPose - anchorInput;
    const runway = delta < 0 ? anchorInput : filmFrames - anchorInput;
    let offset = Math.abs(lead) * (1 - Math.abs(delta) / runway);
    if (delta * lead > 0) {
      // Let the scroll catch up to the carry so successive releases have room.
      offset = Math.min(offset, Math.max(0, Math.abs(lead) - Math.abs(delta) * .6));
    }
    return frame + Math.sign(lead) * offset;
  }

  function move(frame, now) {
    if (frame === input) return;
    if (mode === 'coast' || mode === 'travel') stopPlayback();
    const delta = input === null ? 0 : frame-input;
    const jump = input === null || Math.abs(delta) > filmFrames * .16;
    if (jump || frame <= 0 || frame >= filmFrames) anchorInput = anchorPose = 0;
    const elapsed = Math.min(100, Math.max(12, now-lastInputTime));
    const velocity = Math.abs(delta) * 1000 / (filmFps * elapsed);
    speed = Math.min(2.25, Math.max(.85, velocity*.55 + speed*.45));
    canCoast = !jump && frame > 1 && frame < filmFrames-1;
    direction = canCoast && delta < 0 ? -1 : 1;
    input = frame;
    const pose = Math.round(remap(frame));
    target = mediaFrameForPose(pose, direction < 0);
    lastInputTime = now;
    if (mode !== 'scrub') changeMode('scrub');
  }

  function toChapter(frame, animate) {
    const current = poseFrameAtTime(video.currentTime);
    const backwards = current > frame;
    const start = mediaFrameForPose(Math.round(current), backwards);
    const continuing = mode === 'travel' && !video.paused && Math.abs(video.currentTime * filmFps - start) < 1;
    input = frame;
    if (continuing && animate && Math.abs(frame - current) >= 2) {
      target = mediaFrameForPose(frame, backwards);
      return;
    }
    stopPlayback();
    anchorInput = anchorPose = 0;
    canCoast = false;
    target = mediaFrameForPose(frame, backwards);
    if (!animate || video.readyState < 1 || Math.abs(frame - current) < 2) {
      target = frame;
      changeMode('scrub');
      return;
    }
    travelStart = start;
    playRequested = false;
    changeMode('travel');
    if (Math.abs(video.currentTime * filmFps - start) > .55) video.currentTime = start / filmFps;
  }

  function tick(now) {
    if (mode === 'hold' || video.readyState < 2 || video.seeking || video.error) return false;
    if (mode === 'travel') {
      const position = video.currentTime * filmFps;
      const remaining = target - position;
      if (remaining <= 0 || video.ended) {
        stopPlayback();
        changeMode('scrub');
        return true;
      }
      // Accelerate away from the old composition. Reserve the last few frames
      // for a sub-1x landing, even when a quick gesture skips several chapters.
      const travelled = Math.max(0, position - travelStart);
      const rate = Math.min(8, 1.15 + travelled * .32, .66 + remaining * remaining * .0032);
      const rounded = Math.round(rate * 32) / 32;
      if (video.playbackRate !== rounded) video.playbackRate = rounded;
      if (!playRequested) {
        playRequested = true;
        const token = ++attempt;
        video.play().catch(() => {
          if (token === attempt && mode === 'travel') {
            stopPlayback();
            changeMode('scrub');
          }
        });
      }
      return true;
    }
    if (mode === 'coast') {
      const travelled = Math.abs(poseFrameAtTime(video.currentTime) - startPose);
      if (travelled >= distance || now-started > 3200 || video.ended) {
        rest();
        return false;
      }
      const remaining = 1 - travelled / distance;
      const rate = Math.round((.55 + (speed-.55)*remaining*remaining)*32)/32;
      if (video.playbackRate !== rate) video.playbackRate = rate;
      return true;
    }

    if (Math.abs(video.currentTime * filmFps - target) >= .48) {
      video.currentTime = target / filmFps;
      return false;
    }
    video.dataset.ready = 'true';
    if (canCoast && now-lastInputTime < 70) return true;
    startPose = poseFrameAtTime(video.currentTime);
    const available = direction > 0 ? filmFrames-startPose-1 : startPose-1;
    // Bound accumulated drift on repeated short wheel gestures.
    const carry = 32 - direction*(startPose-input);
    distance = Math.min(available, carry, 16 + speed*9);
    if (!canCoast || distance < 2) {
      rest();
      return false;
    }
    started = now;
    changeMode('coast');
    video.playbackRate = speed;
    const token = ++attempt;
    video.play().catch(() => { if (token === attempt && mode === 'coast') rest(); });
    return true;
  }

  function reset() {
    stopPlayback();
    input = null;
    anchorInput = anchorPose = 0;
    canCoast = false;
    changeMode('scrub');
  }

  return { move, toChapter, tick, reset, suspend: () => {
    if (mode === 'travel') {
      stopPlayback();
      changeMode('scrub');
    }
    if (mode === 'coast') rest();
    canCoast = false;
  } };
}
