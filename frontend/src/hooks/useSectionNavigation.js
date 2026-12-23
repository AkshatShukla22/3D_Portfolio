import { chapterScrollOffset } from '../features/car/studioStageConfig';
import { useEffect, useLayoutEffect } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

// Handle portfolio anchors centrally, including links from another route and 3D camera waypoints.
export default function useSectionNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();

  useEffect(() => {
    const handleClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey
        || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest?.('a[href]');
      if (!anchor || anchor.hasAttribute('download')
        || (anchor.target && anchor.target !== '_self')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || !url.hash) return;
      const destination = anchor.getAttribute('href').startsWith('#') ? '/' : url.pathname;
      if (destination !== '/') return;
      event.preventDefault();
      event.stopPropagation();
      navigate(`/${url.search}${url.hash}`);
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [navigate]);

  useLayoutEffect(() => {
    if (location.pathname !== '/' || !location.hash) return;
    let observer;
    let frame;

    const returningToProject = location.hash === '#projects' && new URLSearchParams(location.search).has('project');
    const restoreAnchor = () => {
      let id;
      try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
      const scrollToTarget = () => {
        const section = document.getElementById(id);
        if (!section) return false;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const behavior = reduced || returningToProject || navigationType === 'POP' ? 'instant' : 'smooth';
        const focusProgress = section.dataset.focusProgress;
        const runway = focusProgress !== undefined ? section.closest('[data-runway-root="true"]') : null;
        if (runway && runway.firstElementChild) {
          const runwayTop = window.scrollY + runway.getBoundingClientRect().top;
          window.scrollTo({
            top: runwayTop + chapterScrollOffset(runway, Number(focusProgress)),
            behavior,
          });
        } else {
          section.scrollIntoView({
            block: 'start',
            behavior,
          });
        }
        return true;
      };
      if (!scrollToTarget()) {
        observer = new MutationObserver(() => {
          if (scrollToTarget()) observer.disconnect();
        });
        observer.observe(document.querySelector('main'), { childList: true, subtree: true });
      }
    };
    if (returningToProject) restoreAnchor();
    else frame = requestAnimationFrame(() => { frame = requestAnimationFrame(restoreAnchor); });

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [location.pathname, location.hash, location.search, location.key, navigationType]);
}
