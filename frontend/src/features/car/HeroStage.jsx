import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { revealShots } from './studioStageConfig';
import styles from './HeroStage.module.css';

export default function HeroStage({ firstName, lastName, title, activeShot, reducedMotion, onSelectChapter }) {
  if (!reducedMotion) {
    return <section className={styles.heroClean} aria-label="Fastback showcase" />;
  }

  return (
    <section className={styles.hero} aria-labelledby="portfolio-name">
      <div className={styles.topline}>
        <span className={styles.credit}>Fastback</span>
        <button onClick={() => onSelectChapter('projects')}>
          Selected work <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.signature}>
        <h1 id="portfolio-name"><span className={styles.name}>{firstName}</span>{' '}<em>{lastName}</em></h1>
        <p>{title}</p>
      </div>
      <div className={styles.transport}>
        <button className={styles.explore} onClick={() => onSelectChapter('about')}>
          <ArrowDown size={16} aria-hidden="true" />
          {reducedMotion ? 'Explore profile' : 'Scroll to explore'}
        </button>
        {!reducedMotion && (
          <nav className={styles.shots} aria-label="Fastback camera shots">
            {revealShots.map((shot, index) => (
              <button key={shot.label} aria-current={index === activeShot ? 'step' : undefined} onClick={() => onSelectChapter('hero', shot.focus)}>
                <span className={styles.tick} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                {shot.label}
              </button>
            ))}
            <span className={styles.track} aria-hidden="true" />
          </nav>
        )}
      </div>
    </section>
  );
}
