import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Calendar, MapPin } from 'lucide-react';
import styles from './ExperienceSection.module.css';

export default function ExperienceSection({ sectionId, entries }) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (!entries.length) return null;

  const total = entries.length;
  const safeIdx = Math.max(0, Math.min(activeIndex, total - 1));
  const current = entries[safeIdx];

  const selectMilestone = (nextIdx) => {
    const wrapped = (nextIdx + total) % total;
    setActiveIndex(wrapped);
  };

  return (
    <section id={sectionId} className={styles.panel} aria-labelledby="experience-heading">
      <header className={styles.header}>
        <div>

          <h2 id="experience-heading" className={styles.title}>Experience</h2>
        </div>

        <div className={styles.stepper}>
          <span className={styles.counter}>
            {String(safeIdx + 1).padStart(2, '0')} <i>/</i> {String(total).padStart(2, '0')}
          </span>
          <button
            type="button"
            className={styles.stepBtn}
            onClick={() => selectMilestone(safeIdx - 1)}
            aria-label="Previous role"
          >
            <ArrowLeft size={15} />
          </button>
          <button
            type="button"
            className={styles.stepBtn}
            onClick={() => selectMilestone(safeIdx + 1)}
            aria-label="Next role"
          >
            <ArrowRight size={15} />
          </button>
        </div>
      </header>

      <nav className={styles.timelineRail} aria-label="Experience milestones">
        {entries.map((item, idx) => {
          const isCurrent = idx === safeIdx;
          return (
            <button
              key={item.id || idx}
              type="button"
              onClick={() => selectMilestone(idx)}
              className={`${styles.stopBtn} ${isCurrent ? styles.stopBtnActive : ''}`}
              aria-pressed={isCurrent}
            >
              <span className={styles.stopIndex}>{String(idx + 1).padStart(2, '0')}</span>
              <span className={styles.stopCompany}>{item.company}</span>
            </button>
          );
        })}
      </nav>

      <article key={current.id || safeIdx} className={styles.milestoneCard}>
        <div className={styles.cardMetaTop}>
          <span className={styles.statusTag}>{current.status}</span>
          <span className={styles.periodTag}>
            <Calendar size={12} aria-hidden="true" />
            <span>{current.period}</span>
          </span>
        </div>

        <h3 className={styles.roleTitle}>
          {current.rolePrefix ? (
            <>
              {current.rolePrefix} <span>{current.roleAccent}</span>
            </>
          ) : (
            current.role
          )}
        </h3>

        <div className={styles.orgRow}>
          <span>
            <Building2 size={13} aria-hidden="true" />
            <strong>{current.company}</strong>
          </span>
          {current.location && (
            <span>
              <MapPin size={13} aria-hidden="true" />
              <span>{current.location}</span>
            </span>
          )}
        </div>

        <p className={styles.summary}>{current.summary}</p>

        {Array.isArray(current.responsibilities) && current.responsibilities.length > 0 && (
          <ul className={styles.responsibilities}>
            {current.responsibilities.slice(0, 4).map(point => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}

        {Array.isArray(current.technologies) && current.technologies.length > 0 && (
          <div className={styles.techRow}>
            {current.technologies.map(tech => (
              <span key={tech} className={styles.techChip}>{tech}</span>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
