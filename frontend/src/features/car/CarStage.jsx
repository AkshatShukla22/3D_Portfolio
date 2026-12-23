import React, { Suspense, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { chapterAtProgress, chapterFrame, filmFrames, poseFrameAtTime, revealEnd, revealShots, runwayMetrics, progressAtScroll, scrollAtProgress } from './studioStageConfig';
import { bindChapterGestures } from './chapterGestures';
import { createScrollFilm } from './scrollFilm';
import styles from './CarStage.module.css';


export default function CarStage({
  chapters,
  activeChapterId,
  onChapterChange,
  onShotChange,
  onSelectChapter,
  reducedMotion,
  children,
}) {
  const [filmFailed, setFilmFailed] = useState(false);
  const [prepared, setPrepared] = useState(() => new Set(['hero']));
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const imagePlane = useRef(null);
  const videoRef = useRef(null);
  const holdRef = useRef(null);
  const meterRef = useRef(null);
  const activeIdRef = useRef(activeChapterId);
  const chaptersRef = useRef(chapters);
  const onChapterChangeRef = useRef(onChapterChange);

  activeIdRef.current = activeChapterId;
  chaptersRef.current = chapters;
  onChapterChangeRef.current = onChapterChange;

  useEffect(() => {
    if (!reducedMotion) return;
    const observer = new IntersectionObserver(entries => {
      const visible = entries.find(entry => entry.isIntersecting);
      if (visible) {
        const chapter = chapters.find(item => item.id === visible.target.dataset.staticChapter);
        if (chapter) onChapterChange(chapter);
      }
    }, { rootMargin: '-30% 0px -69% 0px' });
    trackRef.current.querySelectorAll('[data-static-chapter]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [chapters, onChapterChange, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || filmFailed || activeChapterId !== 'hero') return;
    let cancelled = false;
    let stop;
    import('./filmHold').then(({ animateHeldFrame }) => {
      if (!cancelled) stop = animateHeldFrame(holdRef.current, videoRef.current);
    });
    return () => { cancelled = true; stop?.(); };
  }, [activeChapterId, reducedMotion, filmFailed]);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!stage || !video) return;

    const portrait = matchMedia('(max-aspect-ratio: 4/5)');
    const controller = new AbortController();
    const { signal } = controller;
    let metrics = runwayMetrics(track);
    let visible = false;
    let raf = 0;
    let runwayTop = window.scrollY + track.getBoundingClientRect().top;
    const film = createScrollFilm(video);
    let cameraChapter;
    let unveilLanding = null;
    let previousRise = -1;
    const warmed = new Set(['hero']);

    bindChapterGestures(stage, () => {
      const scroll = window.scrollY - runwayTop;
      if (scroll < -1 || scroll > track.offsetHeight - stage.offsetHeight + 1) return null;
      const list = chaptersRef.current;
      const current = chapterAtProgress(list, progressAtScroll(metrics, scroll), cameraChapter);
      const index = list.indexOf(current);
      const previous = list[index - 1], next = list[index + 1];
      // Back from About lands in the final unveil shot, ready to scrub again.
      const previousPose = previous?.id === 'hero' ? revealEnd * .88 : previous?.focusProgress;
      return {
        min: previous ? runwayTop + Math.round(scrollAtProgress(metrics, previousPose)) : -Infinity,
        max: next ? runwayTop + Math.round(scrollAtProgress(metrics, next.focusProgress)) : Infinity,
      };
    }, () => video.dataset.motion === 'travel', signal);

    function prepare(id) {
      if (!id || warmed.has(id)) return;
      warmed.add(id);
      setPrepared(current => new Set(current).add(id));
    }

    function update(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      const scroll = Math.max(0, window.scrollY - runwayTop);
      const progress = progressAtScroll(metrics, scroll);
      const reveal = Math.min(1, progress / revealEnd);
      const list = chaptersRef.current;
      const chapter = chapterAtProgress(list, progress, cameraChapter);
      const inUnveil = chapter.id === 'hero';
      const destination = inUnveil ? reveal * filmFrames : chapterFrame(chapter);
      const cameraFrame = video.error ? destination : poseFrameAtTime(video.currentTime);
      if (chapter.id !== cameraChapter) {
        // On a fresh deep link, land directly on the requested composition.
        // During navigation, retarget from the frame the visitor is seeing.
        const animate = Boolean(cameraChapter) && (cameraChapter !== 'hero' || cameraFrame > 1);
        unveilLanding = inUnveil && animate ? Math.round(destination) : null;
        if (!inUnveil || animate) film.toChapter(Math.round(destination), animate);
        cameraChapter = chapter.id;
      }
      if (inUnveil) {
        if (unveilLanding !== null && Math.round(destination) !== unveilLanding) {
          if (video.dataset.motion === 'travel') {
            unveilLanding = Math.round(destination);
            film.toChapter(unveilLanding, true);
          } else {
            unveilLanding = null;
          }
        }
        if (unveilLanding === null) film.move(destination, now);
      }
      prepare(chapter.id);
      if (chapter.id !== activeIdRef.current) {
        activeIdRef.current = chapter.id;
        onChapterChangeRef.current(chapter);
      }
      const rise = Math.min(1, Math.max(0, (cameraFrame - filmFrames) / (chapterFrame(list[1]) - filmFrames)));
      if (rise !== previousRise) {
        imagePlane.current.style.setProperty('--camera-rise', (-16 * rise * rise * (3 - 2 * rise)).toFixed(2) + 'svh');
        previousRise = rise;
      }
      if (meterRef.current && meterRef.current.value !== progress) meterRef.current.value = progress;
      const frame = Math.round(reveal * filmFrames);
      if (track.dataset.revealFrame !== String(frame)) {
        track.dataset.revealFrame = String(frame);
        const shot = revealShots.findLastIndex(item => reveal >= item.start);
        if (track.dataset.shot !== String(shot)) {
          track.dataset.shot = String(shot);
          onShotChange(shot);
        }
        track.style.setProperty('--reveal-progress', String(reveal));
        track.style.setProperty('--intro-opacity', String(1 - Math.min(1, reveal / .16)));
        track.dataset.phase = reveal >= 1 ? 'revealed' : reveal ? 'revealing' : 'covered';
      }
      if (film.tick(now)) schedule();
    }

    function schedule() {
      if (visible && !document.hidden && !raf) raf = requestAnimationFrame(update);
    }

    function selectFilm() {
      if (!visible) return;
      const url = '/assets/fastback' + (portrait.matches ? '-phone' : '') + '.mp4?v=8';
      if (video.getAttribute('src') !== url) {
        video.dataset.ready = 'false';
        film.reset();
        cameraChapter = undefined;
        setFilmFailed(false);
        video.src = url;
      }
      schedule();
    }

    const resize = new ResizeObserver(() => {
      metrics = runwayMetrics(track);
      runwayTop = window.scrollY + track.getBoundingClientRect().top;
      schedule();
    });
    resize.observe(track);
    resize.observe(stage);
    const nearby = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          prepare(entry.target.dataset.chapterAnchor);
          nearby.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -55% 0px' });
    const story = track.querySelector('[data-chapter-story]');
    function observeBands() {
      for (const band of story.children) {
        resize.observe(band);
        if (!warmed.has(band.dataset.chapterAnchor)) nearby.observe(band);
      }
    }
    observeBands();
    const bandChanges = new MutationObserver(observeBands);
    bandChanges.observe(story, { childList: true });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) selectFilm();
      else film.suspend();
    });
    observer.observe(track);
    video.addEventListener('loadeddata', schedule, { signal });
    video.addEventListener('canplay', schedule, { signal });
    video.addEventListener('seeked', () => {
      video.dataset.ready = 'true';
      schedule();
    }, { signal });
    video.addEventListener('error', () => {
      video.dataset.ready = 'false';
      setFilmFailed(true);
    }, { signal });
    portrait.addEventListener('change', selectFilm, { signal });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) film.suspend();
      else schedule();
    }, { signal });
    window.addEventListener('scroll', schedule, { passive: true, signal });

    return () => {
      controller.abort();
      observer.disconnect();
      resize.disconnect();
      nearby.disconnect();
      bandChanges.disconnect();
      cancelAnimationFrame(raf);
      film.suspend();
      video.removeAttribute('src');
      video.load();
    };
  }, [reducedMotion, onShotChange]);

  const slotElements = React.Children.toArray(children);

  const activeIndex = Math.max(0, chapters.findIndex(ch => ch.id === activeChapterId));
  const activeChapter = chapters[activeIndex] || chapters[0];
  const prevChapter = activeIndex > 0 ? chapters[activeIndex - 1] : null;
  const nextChapter = activeIndex < chapters.length - 1 ? chapters[activeIndex + 1] : null;

  if (reducedMotion) {
    return (
      <div className={styles.reducedWrapper} ref={trackRef}>
        <section id="hero-unveil" data-static-chapter="hero" className={styles.reducedHero} aria-label="Fastback showcase">
          <picture className={styles.reducedPicture}>
            <source media="(max-aspect-ratio: 4/5)" srcSet="/assets/fastback-phone-revealed.webp" />
            <img className={styles.poster} src="/assets/fastback-revealed.webp" alt="Black classic Mustang fastback in dark studio lighting" />
          </picture>
          <div className={styles.reducedHeroOverlay}>{slotElements[0]}</div>
        </section>
        <div className={styles.reducedFlow}>
          {slotElements.slice(1).map((child, index) => {
            const chapter = chapters[index + 1];
            return (
              <div className={styles.staticChapter} key={chapter.id} data-side={chapter.placement} data-static-chapter={chapter.id}>
                <img className={styles.chapterImage} alt="" loading="lazy" src={'/assets/chapters/' + chapter.id + '.webp'} />
                <Suspense fallback={null}>{child}</Suspense>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={styles.runway}
      ref={trackRef}
      data-runway-root="true"
      data-phase="covered"
      data-shot="0"
      data-chapter-count={chapters.length}
      data-active-chapter={activeChapter?.id || 'hero'}
      data-placement={activeChapter?.placement || 'hero'}
    >
      <div className={styles.viewport} ref={stageRef} role="region" aria-label="Fastback showcase and portfolio chapters">
        <div ref={imagePlane} className={styles.stageMedia} aria-hidden="true">
          <picture className={styles.covered}>
            <source media="(max-aspect-ratio: 4/5)" srcSet="/assets/fastback-phone-covered.webp" />
            <img className={styles.poster} src="/assets/fastback-covered.webp" alt="" fetchPriority="high" />
          </picture>
          <picture className={styles.revealed}>
            <source media="(max-aspect-ratio: 4/5)" srcSet="/assets/fastback-phone-revealed.webp" />
            <img className={styles.poster} src="/assets/fastback-revealed.webp" alt="" loading="lazy" />
          </picture>
          <video
            ref={videoRef}
            className={styles.film}
            preload="auto"
            muted
            playsInline
            disablePictureInPicture
          />
          <canvas ref={holdRef} className={styles.heldFilm} aria-hidden="true" />
          {filmFailed && activeChapter?.id !== 'hero' && (
            <img className={styles.filmStill} src={'/assets/chapters/' + activeChapter.id + '.webp'} alt="" />
          )}
        </div>

        {/* Dynamic scrim shifts clear dark space around whichever side hosts the active section */}
        <div className={styles.scrim} data-placement={activeChapter.placement} aria-hidden="true">
          <span data-side="left" /><span data-side="right" /><span data-side="top" />
        </div>

        <div className={styles.deck}>
          {chapters.map((chapter, index) => {
            if (chapter.id === 'hero') return null;
            const active = chapter.id === activeChapterId;
            if (!active && !prepared.has(chapter.id)) return null;
            return (
              <div key={chapter.id} className={styles.panel} data-panel={chapter.id}
                data-placement={chapter.placement} data-active={active}
                aria-hidden={!active} inert={!active}>
                <Suspense fallback={null}>{slotElements[index]}</Suspense>
              </div>
            );
          })}
        </div>

        {/* Right Edge Interactive Camera Telemetry Rail */}
        <aside className={styles.telemetryRail} aria-label="Chapter progress and camera angles">
          <button
            type="button"
            className={styles.railArrow}
            disabled={!prevChapter}
            onClick={() => prevChapter && onSelectChapter?.(prevChapter.id)}
            aria-label={prevChapter ? `Previous chapter: ${prevChapter.navLabel}` : 'At first chapter'}
          >
            <ChevronUp size={15} />
          </button>

          <div className={styles.railDots}>
            {chapters.map(ch => {
              const isCurrent = ch.id === activeChapterId;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChapter?.(ch.id)}
                  className={`${styles.railDot} ${isCurrent ? styles.railDotActive : ''}`}
                  aria-label={`Jump to ${ch.num} ${ch.title}`}
                  title={`${ch.num} · ${ch.title}`}
                >
                  <span className={styles.railDotTip}>{ch.num} {ch.navLabel}</span>
                  <span className={styles.railPip} />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={styles.railArrow}
            disabled={!nextChapter}
            onClick={() => nextChapter && onSelectChapter?.(nextChapter.id)}
            aria-label={nextChapter ? `Next chapter: ${nextChapter.navLabel}` : 'At final chapter'}
          >
            <ChevronDown size={15} />
          </button>

          
        </aside>

        {/* Bottom Studio Progress Trace */}
        <div className={styles.progressBarWrap} aria-hidden="true">
          <progress ref={meterRef} className={styles.progressBar} max={1} value={0} />
        </div>
      </div>

      <div className={styles.story} data-chapter-story>
        {chapters.map((chapter, index) => (
          <div key={chapter.id} id={chapter.anchorId}
            className={index === 0 ? styles.openingBand : styles.chapterBand}
            data-chapter-anchor={chapter.id} data-chapter={chapter.id}
            data-focus-progress={chapter.focusProgress} aria-hidden="true" />
        ))}
      </div>
    </div>
  );
}
