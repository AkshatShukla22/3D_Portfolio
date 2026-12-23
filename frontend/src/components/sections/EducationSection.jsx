import React, { useState, useEffect } from 'react';
import { GraduationCap } from 'lucide-react';
import { EDUCATION_MILESTONES } from '../../data/projectsData';
import { formatEducationEntry } from '../../features/education/education';
import api from '../../config/api';
import styles from './EducationSection.module.css';

export default function EducationSection({ sectionId }) {
  const [entries, setEntries] = useState(EDUCATION_MILESTONES);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/education', { signal: controller.signal })
      .then(res => {
        if (res.data.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
          setEntries(res.data.data.map(formatEducationEntry));
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          console.warn('[Education] Could not load academic records:', err.message);
        }
      });
    return () => controller.abort();
  }, []);

  if (!entries.length) return null;

  const safeIdx = Math.max(0, Math.min(activeIndex, entries.length - 1));
  const current = entries[safeIdx];

  return (
    <section id={sectionId} className={styles.panel} aria-labelledby="education-heading">
      <div className={styles.leftTabs}>
        <header className={styles.header}>

          <h2 id="education-heading" className={styles.title}>Education</h2>
        </header>

        <div className={styles.tabList} role="tablist" aria-label="Academic qualifications">
          {entries.map((item, idx) => {
            const isCurrent = idx === safeIdx;
            return (
              <button
                key={item._id || item.degree || idx}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => setActiveIndex(idx)}
                className={`${styles.tabBtn} ${isCurrent ? styles.tabBtnActive : ''}`}
              >

                <span className={styles.tabMeta}>
                  <strong>{item.period}</strong>
                  <span>{item.institution}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <article key={current._id || current.degree || safeIdx} className={styles.dossier}>
        <div className={styles.dossierTop}>
          <span className={styles.statusBadge}>
            <GraduationCap size={14} aria-hidden="true" />
            <span>{current.status}</span>
          </span>
          
        </div>

        <h3 className={styles.degree}>{current.degree}</h3>
        <div className={styles.institutionRow}>
          {current.logoUrl && (
            <img src={current.logoUrl} alt="" className={styles.instLogo} loading="lazy" />
          )}
          <span>{current.institution}</span>
          {current.fieldOfStudy && <span className={styles.fieldSep}>· {current.fieldOfStudy}</span>}
        </div>

        <p className={styles.summary}>{current.summary}</p>

        {Array.isArray(current.highlights) && current.highlights.length > 0 && (
          <ul className={styles.highlights} aria-label="Areas of study">
            {current.highlights.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}
