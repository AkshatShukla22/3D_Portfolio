import { useCallback, useEffect, useRef, useState } from 'react';

const TURN_DURATION = 2000;
const BOOK_WHEEL_MULTIPLIER = 1.5;

// Scroll chooses a page; CSS plays the entire turn, even when scrolling stops.
export default function useBookPageTurns(sectionRef, pageCount, enabled) {
  const [bookState, setBookState] = useState({ turned: 0, turning: null, direction: 1 });
  const controllerRef = useRef(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !enabled) return undefined;

    let disposed = false;
    let frame = null;
    let completionTimer = null;
    let target = 0;
    let state = { turned: 0, turning: null, direction: 1 };
    let touchY = null;

    const publish = (next) => {
      state = next;
      if (!disposed) setBookState(next);
    };

    const pump = () => {
      if (disposed || state.turning !== null || state.turned === target) return;

      const direction = target > state.turned ? 1 : -1;
      const turning = direction === 1 ? state.turned : state.turned - 1;
      publish({ ...state, turning, direction });

      // Handles interrupted animation events (background tabs or browser resizing).
      completionTimer = window.setTimeout(completeTurn, TURN_DURATION + 160);
    };

    function completeTurn() {
      if (disposed || state.turning === null) return;
      window.clearTimeout(completionTimer);
      completionTimer = null;
      publish({
        turned: state.turned + state.direction,
        turning: null,
        direction: state.direction,
      });
      // Commit the resting pose before starting a queued sheet.
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(pump);
      });
    }

    const updateTarget = () => {
      const stage = section.firstElementChild;
      const distance = Math.max(section.offsetHeight - stage.clientHeight, 1);
      const progress = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / distance));
      // A small scroll opens the cover; each subsequent short segment turns a page.
      const nextTarget = Math.min(pageCount, Math.max(0, Math.floor(progress * pageCount + 0.8)));
      target = nextTarget;
      pump();
    };

    // Hold only an attempted section exit while a turn is unfinished.
    // Normal scrolling within the reading area and completed-book exits stay native.
    const guardExit = (delta, event) => {
      if (!event.cancelable || delta === 0) return;
      const rect = section.getBoundingClientRect();
      const stageHeight = section.firstElementChild.clientHeight;
      if (rect.top > 1 || rect.bottom < stageHeight - 1) return;

      const distance = section.offsetHeight - stageHeight;
      const offset = -rect.top;
      const forwardPending = state.turned < pageCount || state.turning !== null;
      const reversePending = state.turned > 0 || state.turning !== null;
      let boundary = null;

      if (delta > 0 && forwardPending && offset + delta >= distance) {
        boundary = distance - 1;
      } else if (delta < 0 && reversePending && offset + delta <= 0) {
        boundary = 1;
      }

      if (boundary === null) return;
      event.preventDefault();
      window.scrollBy({ top: boundary - offset, behavior: 'instant' });
      updateTarget();
    };

    const onWheel = (event) => {
      if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      // Never accelerate the rest of the document, entry, or completed exits.
      const rect = section.getBoundingClientRect();
      const stageHeight = section.firstElementChild.clientHeight;
      if (rect.top > 1 || rect.bottom < stageHeight - 1) return;
      // Leave nested controls and independently scrollable panels native.
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      for (let node = event.target; node instanceof Element && node !== document.body; node = node.parentElement) {
        if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return;
      }
      const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      const delta = event.deltaY * multiplier;
      const pending = delta > 0
        ? state.turned < pageCount || state.turning !== null
        : state.turned > 0 || state.turning !== null;
      if (!pending || !event.cancelable) return;
      const bookDelta = delta * BOOK_WHEEL_MULTIPLIER;
      guardExit(bookDelta, event);
      if (!event.defaultPrevented) {
        event.preventDefault();
        window.scrollBy({ top: bookDelta, behavior: 'instant' });
        updateTarget();
      }
    };

    const onTouchStart = (event) => {
      touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
    };

    const onTouchMove = (event) => {
      if (touchY === null || event.touches.length !== 1) return;
      const nextY = event.touches[0].clientY;
      guardExit(touchY - nextY, event);
      touchY = nextY;
    };

    const onKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.closest?.('input, textarea, select, button, a, [contenteditable="true"]')) return;
      const keyDelta = {
        ArrowDown: 64, ArrowUp: -64,
        PageDown: window.innerHeight * 0.85, PageUp: -window.innerHeight * 0.85,
        End: Infinity, Home: -Infinity,
        ' ': window.innerHeight * (event.shiftKey ? -0.85 : 0.85),
      }[event.key];
      if (keyDelta !== undefined) guardExit(keyDelta, event);
    };

    controllerRef.current = { completeTurn };
    publish(state);
    updateTarget();
    // Capture also catches scrolling in an enclosing app scroll container.
    window.addEventListener('scroll', updateTarget, { passive: true, capture: true });
    window.addEventListener('resize', updateTarget);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    const resizeObserver = new ResizeObserver(updateTarget);
    resizeObserver.observe(section);

    return () => {
      disposed = true;
      controllerRef.current = null;
      window.removeEventListener('scroll', updateTarget, true);
      window.removeEventListener('resize', updateTarget);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKeyDown);
      resizeObserver.disconnect();
      window.clearTimeout(completionTimer);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [sectionRef, pageCount, enabled]);

  const onTurnEnd = useCallback((event) => {
    if (event.target !== event.currentTarget) return;
    if (!/pageTurnForward|pageTurnReverse/.test(event.animationName)) return;
    controllerRef.current?.completeTurn();
  }, []);

  return { ...bookState, onTurnEnd };
}
