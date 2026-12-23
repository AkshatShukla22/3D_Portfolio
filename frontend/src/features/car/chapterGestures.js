// Leave native scrolling in charge until a gesture reaches its adjacent shot.
// A wheel sequence includes the trailing trackpad deltas. A swipe includes the
// browser's fling after touchend, which can otherwise cross several short bands.
export function bindChapterGestures(stage, getBounds, isTravelling, signal) {
  const wheelGap = 200;
  let bounds = null;
  let source = '';
  let lastWheel = -Infinity;
  let wheelDirection = 0;
  let touching = false;
  let touchX = 0;
  let touchY = 0;
  let touchScroll = 0;
  let touchIdle = 0;

  function clear() {
    bounds = null;
    source = '';
    touching = false;
    clearTimeout(touchIdle);
  }

  function clamp(y) {
    return Math.max(bounds.min, Math.min(bounds.max, y));
  }

  function scrollsInside(target, delta) {
    for (let el = target; el instanceof Element && el !== stage && el !== document.body; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      if (!/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
      if (delta < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
    return false;
  }

  function guardDelta(event, delta) {
    if (!bounds || !event.cancelable) return;
    const next = window.scrollY + delta;
    const limit = clamp(next);
    if (limit === next || scrollsInside(event.target, delta)) return;
    event.preventDefault();
    if (window.scrollY !== limit) window.scrollTo({ top: limit, behavior: 'instant' });
  }

  stage.addEventListener('wheel', event => {
    if (event.ctrlKey || event.defaultPrevented || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const now = performance.now();
    const direction = Math.sign(event.deltaY);
    const sameLanding = direction === wheelDirection && isTravelling();
    const reversed = direction !== wheelDirection && Math.abs(event.deltaY) >= 12;
    if (source !== 'wheel' || reversed || (now - lastWheel > wheelGap && !sameLanding)) bounds = getBounds();
    source = 'wheel';
    lastWheel = now;
    wheelDirection = direction;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    guardDelta(event, event.deltaY * unit);
  }, { passive: false, signal });

  stage.addEventListener('touchstart', event => {
    clear();
    if (event.touches.length !== 1) return;
    bounds = getBounds();
    source = 'touch';
    touching = true;
    touchX = event.touches[0].clientX;
    touchY = event.touches[0].clientY;
    touchScroll = window.scrollY;
  }, { passive: true, signal });
  stage.addEventListener('touchmove', event => {
    if (source !== 'touch' || !bounds || !Number.isFinite(bounds.min) ||
      !event.cancelable || event.touches.length !== 1) return;
    const delta = touchY - event.touches[0].clientY;
    if (Math.abs(delta) <= Math.abs(touchX - event.touches[0].clientX) ||
      (delta > 0 && !Number.isFinite(bounds.max)) || scrollsInside(event.target, delta)) return;
    // Follow the finger inside the pinned chapters. Owning this pan before
    // lift-off avoids a compositor fling that can outlive a scrollend event.
    event.preventDefault();
    const top = clamp(touchScroll + delta);
    if (window.scrollY !== top) window.scrollTo({ top, behavior: 'instant' });
  }, { passive: false, signal });
  function releaseAfterMomentum() {
    clearTimeout(touchIdle);
    touchIdle = window.setTimeout(clear, 300);
  }
  stage.addEventListener('touchend', event => {
    touching = event.touches.length > 0;
    if (source === 'touch' && !touching) releaseAfterMomentum();
  }, { passive: true, signal });
  stage.addEventListener('touchcancel', clear, { signal });
  window.addEventListener('scroll', () => {
    if (!bounds || (source === 'wheel' && performance.now() - lastWheel > wheelGap)) return;
    const y = window.scrollY;
    const limit = clamp(y);
    if (limit !== y) window.scrollTo({ top: limit, behavior: 'instant' });
    if (source === 'touch' && !touching) releaseAfterMomentum();
  }, { passive: true, signal });
  signal.addEventListener('abort', clear, { once: true });

  // Start fresh for links, browser history, the scrollbar and keyboard commands.
  window.addEventListener('pointerdown', clear, { capture: true, signal });
  window.addEventListener('popstate', clear, { signal });
  window.addEventListener('keydown', event => {
    clear();
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest?.('input, textarea, select, button, a, [contenteditable="true"], dialog')) return;
    const down = event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey);
    const up = event.key === 'PageUp' || (event.key === ' ' && event.shiftKey);
    if (!down && !up) return;
    bounds = getBounds();
    guardDelta(event, (down ? 1 : -1) * stage.clientHeight);
    clear();
  }, { signal });
}
