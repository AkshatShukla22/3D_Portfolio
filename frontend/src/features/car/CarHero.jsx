import { useEffect, useRef } from 'react';
import styles from './CarHero.module.css';

import { filmFrames, filmFps } from './studioStageConfig';

export default function CarHero({ firstName, lastName, title }) {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const meterRef = useRef(null);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const portrait = matchMedia('(max-aspect-ratio: 4/5)');
    const controller = new AbortController();
    const { signal } = controller;
    let mounted = true;
    let active = false;
    let rafId = 0;
    let renderStudio = null;
    let initPromise = null;
    let fellBack = false;
    let warmupFrames = 0;
    let slowFrames = 0;
    let lastRenderAt = 0;

    let targetProgress = 0;
    let smoothProgress = 0;
    let windTime = 0;
    let idleFactor = 0;
    let lastScrollAt = -1e6;
    let prevTime = 0;
    let requestedFrame = 0;
    let lastSeek = -1;

    function fallbackToVideo() {
      if (fellBack || !mounted) return;
      fellBack = true;
      renderStudio?.dispose?.();
      renderStudio = null;
      canvas.dataset.ready = 'false';
      const url = '/assets/fastback' + (portrait.matches ? '-phone' : '') + '.mp4';
      if (video.getAttribute('src') !== url) video.src = url;
      seekVideo();
    }

    function measureTarget() {
      const travel = track.offsetHeight - track.firstElementChild.offsetHeight;
      targetProgress = motion.matches ? 1 : Math.min(1, Math.max(0, -track.getBoundingClientRect().top / Math.max(1, travel)));
      if (motion.matches) smoothProgress = 1;
    }

    function seekVideo() {
      if (!active || motion.matches || renderStudio || video.readyState < 2 || video.seeking || requestedFrame === lastSeek) return;
      lastSeek = requestedFrame;
      const time = requestedFrame / filmFps;
      if (Math.abs(video.currentTime - time) > .002) video.currentTime = time;
    }

    function ensureStudio() {
      if (motion.matches || fellBack || renderStudio || initPromise) return;
      canvas.width = Math.max(1, stage.clientWidth || window.innerWidth);
      canvas.height = Math.max(1, stage.clientHeight || window.innerHeight);
      initPromise = import('./studio')
        .then(({ createStudio }) => createStudio(canvas, { live: true }))
        .then(fn => {
          if (!mounted || fellBack) {
            fn.dispose?.();
            return;
          }
          renderStudio = fn;
          renderStudio.resize?.(stage.clientWidth, stage.clientHeight);
          renderStudio(smoothProgress, windTime, idleFactor);
          lastRenderAt = performance.now();
          canvas.dataset.ready = 'true';
          video.dataset.ready = 'false';
          video.removeAttribute('src');
          video.load();
          kickLoop();
        })
        .catch(() => {
          fallbackToVideo();
        });
    }

    function tick(now) {
      rafId = 0;
      if (!active || document.hidden || motion.matches) return;
      const rawDelta = prevTime ? now - prevTime : 16.7;
      if (!prevTime) prevTime = now;
      const dt = Math.min(.05, Math.max(.001, (now - prevTime) / 1000));
      prevTime = now;

      const sinceScroll = now - lastScrollAt;
      const diff = targetProgress - smoothProgress;
      // Snappy response during active scroll, transitioning into slow-motion deceleration tail upon stop.
      const isCoasting = sinceScroll > 110;
      const dampRate = isCoasting ? 2.0 : 8.5;
      smoothProgress += diff * (1 - Math.exp(-dt * dampRate));
      if (Math.abs(targetProgress - smoothProgress) < .00012) smoothProgress = targetProgress;

      const velocity = Math.abs(diff) / dt;
      const windSpeed = .72 + .48 * Math.min(1, velocity * 3.0);
      windTime += dt * windSpeed;

      const idleGoal = isCoasting && Math.abs(diff) < .025 ? 1 : 0;
      idleFactor += (idleGoal - idleFactor) * (1 - Math.exp(-dt * 2.2));

      meterRef.current.style.transform = 'scaleX(' + smoothProgress + ')';
      track.dataset.phase = smoothProgress < .18 ? 'covered' : smoothProgress < .88 ? 'revealing' : 'revealed';
      requestedFrame = Math.round(smoothProgress * filmFrames);

      if (renderStudio) {
        const settling = Math.abs(targetProgress - smoothProgress) > .00025 || idleFactor < .96;
        const midUnveil = smoothProgress >= .005 && smoothProgress < .992;
        const minInterval = (settling || midUnveil) ? 0 : 30;
        if (!minInterval || now - lastRenderAt >= minInterval) {
          renderStudio(smoothProgress, windTime, idleFactor);
          lastRenderAt = now;
          if (!minInterval && rawDelta < 500) {
            warmupFrames++;
            if (warmupFrames > 18) {
              if (rawDelta > 58) slowFrames++;
              else if (slowFrames > 0) slowFrames--;
              if (slowFrames >= 14) {
                fallbackToVideo();
                rafId = requestAnimationFrame(tick);
                return;
              }
            }
          }
        }
        rafId = requestAnimationFrame(tick);
      } else {
        seekVideo();
        if (Math.abs(targetProgress - smoothProgress) > .0002) {
          rafId = requestAnimationFrame(tick);
        } else {
          prevTime = 0;
        }
      }
    }

    function kickLoop() {
      if (active && !document.hidden && !motion.matches && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function onScroll() {
      measureTarget();
      lastScrollAt = performance.now();
      kickLoop();
    }

    function onResize() {
      slowFrames = 0;
      prevTime = 0;
      measureTarget();
      if (renderStudio && stage) {
        renderStudio.resize?.(stage.clientWidth, stage.clientHeight);
      }
      kickLoop();
    }

    function selectFilm() {
      video.dataset.ready = 'false';
      lastSeek = -1;
      if (motion.matches) {
        video.removeAttribute('src');
        video.load();
        canvas.dataset.ready = 'false';
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (active) {
        if (!fellBack) ensureStudio();
        if (!renderStudio) {
          const url = '/assets/fastback' + (portrait.matches ? '-phone' : '') + '.mp4';
          if (video.getAttribute('src') !== url) video.src = url;
        }
      }
      measureTarget();
      meterRef.current.style.transform = 'scaleX(' + smoothProgress + ')';
      track.dataset.phase = smoothProgress < .18 ? 'covered' : smoothProgress < .88 ? 'revealing' : 'revealed';
      kickLoop();
    }

    function decoded() {
      if (video.readyState >= 2 && !motion.matches) video.dataset.ready = 'true';
      seekVideo();
    }
    video.addEventListener('loadeddata', decoded, { signal });
    video.addEventListener('seeked', decoded, { signal });
    video.addEventListener('error', () => { video.dataset.ready = 'false'; }, { signal });

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(stage);

    const observer = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active) {
        slowFrames = 0;
        prevTime = 0;
        if (!fellBack) ensureStudio();
        if (!renderStudio && (!video.hasAttribute('src') || (!motion.matches && !video.currentSrc.endsWith(portrait.matches ? 'fastback-phone.mp4' : 'fastback.mp4')))) {
          selectFilm();
        } else {
          kickLoop();
        }
      } else {
        cancelAnimationFrame(rafId);
        rafId = 0;
        prevTime = 0;
      }
    });
    observer.observe(track);

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        prevTime = 0;
      } else {
        slowFrames = 0;
        prevTime = 0;
        kickLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility, { signal });
    window.addEventListener('scroll', onScroll, { passive: true, signal });
    window.addEventListener('resize', onResize, { signal });
    portrait.addEventListener('change', selectFilm, { signal });
    motion.addEventListener('change', selectFilm, { signal });

    measureTarget();
    smoothProgress = targetProgress;
    meterRef.current.style.transform = 'scaleX(' + smoothProgress + ')';
    track.dataset.phase = smoothProgress < .18 ? 'covered' : smoothProgress < .88 ? 'revealing' : 'revealed';

    return () => {
      mounted = false;
      controller.abort();
      observer.disconnect();
      resizeObserver.disconnect();
      cancelAnimationFrame(rafId);
      renderStudio?.dispose?.();
      video.removeAttribute('src');
      video.load();
    };
  }, []);

  return (
    <section className={styles.track} ref={trackRef} aria-label="Fastback unveiling">
      <div className={styles.screen}>
        <div className={styles.stage} ref={stageRef}>
          <picture className={styles.covered}>
            <source media="(max-aspect-ratio: 4/5)" srcSet="/assets/fastback-phone-covered.webp" />
            <img className={styles.poster} src="/assets/fastback-covered.webp" alt="" fetchPriority="high" />
          </picture>
          <picture className={styles.revealed}>
            <source media="(max-aspect-ratio: 4/5)" srcSet="/assets/fastback-phone-revealed.webp" />
            <img className={styles.poster} src="/assets/fastback-revealed.webp" alt="" loading="lazy" />
          </picture>
          <video ref={videoRef} className={styles.film} preload="auto" muted playsInline disablePictureInPicture
            aria-label="A silver cover slides off a black Mustang-inspired fastback beneath crossing studio lights as you scroll." />
          <canvas ref={canvasRef} className={styles.webgl} data-ready="false" aria-hidden="true" />
        </div>
        <div className={styles.intro}>
          <p>{title}</p>
          <h1>{firstName}<br />{lastName}<i>.</i></h1>
        </div>
        <div className={styles.caption}>
          <span>Fastback <i>/</i> Studio study</span>
          <span className={styles.cue}>Scroll to unveil ↓</span>
          <a href="#profile-intro">Skip to profile ↗</a>
        </div>
        <div className={styles.rail}><div ref={meterRef} /></div>
      </div>
    </section>
  );
}
