import { useEffect, useRef, useState } from 'react';
import { useProfile } from '../../context/ProfileContext';
import styles from './CinematicNav.module.css';

export default function CinematicNav({ chapters, activeChapterId }) {
  const { firstName, lastName } = useProfile();
  const [open, setOpen] = useState(false);
  const header = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = event => {
      if (!header.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
  }, [open]);

  const closeMenu = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  return (
    <header ref={header} className={styles.header} onKeyDown={event => {
      if (open && event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
      }
    }}>
      <div className={styles.controls}>
        <a href="#hero-unveil" className={styles.signature}
          aria-label={`${firstName} ${lastName}, back to top`} onClick={() => setOpen(false)}>
          {firstName?.[0]}{lastName?.[0]}
        </a>
        <button type="button" className={styles.toggle} ref={trigger}
          aria-expanded={open} aria-controls="portfolio-chapter-menu"
          onClick={() => setOpen(value => !value)}>
          Menu<span className={styles.strokes} aria-hidden="true" />
        </button>
      </div>
      <nav id="portfolio-chapter-menu" aria-label="Portfolio chapters"
        className={styles.panel} data-open={open} inert={!open} aria-hidden={!open}>
        {chapters.map(chapter => (
          <a key={chapter.id} href={`#${chapter.anchorId}`}
            className={styles.link} onClick={closeMenu}
            aria-current={chapter.id === activeChapterId ? 'location' : undefined}>
            <span className={styles.number} aria-hidden="true">{chapter.num}</span>
            {chapter.navLabel}
          </a>
        ))}
      </nav>
    </header>
  );
}
