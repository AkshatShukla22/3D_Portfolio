import React, { useState, useEffect, useMemo } from 'react';
import { Braces, Database, Server, Workflow, Code2, Terminal, Download } from 'lucide-react';
import { useProfile } from '../../context/ProfileContext';
import { getSkills } from '../../services/skillService';
import useTypewriter from '../../hooks/useTypewriter';
import { normalizeUrl, isExternalUrl } from '../../utils/helpers';
import ContactIcon from '../../features/contact/ContactIcon';
import styles from './AboutSection.module.css';

const DEFAULT_ABOUT_TECH = [
  { name: 'React', aboutSubtitle: 'FRONTEND CORE' },
  { name: 'Node.js', aboutSubtitle: 'RUNTIME & APIS' },
  { name: 'MongoDB', aboutSubtitle: 'DATA LAYER' },
  { name: 'REST APIs', aboutSubtitle: 'ARCHITECTURE' },
];

const getFallbackIcon = (name = '', category = '') => {
  const n = (name || '').toLowerCase();
  const c = (category || '').toLowerCase();
  if (n.includes('react') || n.includes('frontend')) return Braces;
  if (n.includes('mongo') || n.includes('sql') || n.includes('data') || n.includes('redis') || c.includes('database')) return Database;
  if (n.includes('node') || n.includes('express') || n.includes('backend') || n.includes('server')) return Server;
  if (n.includes('api') || n.includes('postman') || n.includes('git') || n.includes('cloud')) return Workflow;
  if (n.includes('python') || n.includes('type') || n.includes('java') || n.includes('c++') || n.includes('c#')) return Code2;
  return Terminal;
};

const parseStat = (val, defaultVal = '15+') => {
  const str = String(val ?? defaultVal).trim();
  if (str.endsWith('+')) return { num: str.slice(0, -1), plus: '+' };
  return { num: str, plus: '' };
};

export default function AboutSection({ sectionId, active = true }) {
  const {
    firstName,
    title,
    titles,
    aboutDesc,
    shortDesc,
    projectsCompleted,
    experienceYears,
    resumeUrl,
    contactLinks,
  } = useProfile();

  const [dynamicSkills, setDynamicSkills] = useState([]);
  const { text: animatedRole, isTyping } = useTypewriter(titles, 62, 24, 1900, 300, active);

  useEffect(() => {
    let isMounted = true;
    const fetchAboutSkills = async () => {
      try {
        const res = await getSkills();
        if (res.data.success && Array.isArray(res.data.data)) {
          const featured = res.data.data
            .filter(s => s.showInAbout)
            .sort((a, b) => (a.aboutOrder || 0) - (b.aboutOrder || 0));
          if (isMounted && featured.length > 0) {
            setDynamicSkills(featured);
          }
        }
      } catch (err) {
        console.warn('[AboutSection] Error loading skills:', err.message);
      }
    };
    fetchAboutSkills();
    return () => { isMounted = false; };
  }, []);

  const displayTechnologies = useMemo(() => {
    const source = dynamicSkills.length > 0 ? dynamicSkills : DEFAULT_ABOUT_TECH;
    return source.slice(0, 4).map(s => ({
      name: s.name,
      note: s.aboutSubtitle || 'CORE',
      iconUrl: s.iconUrl || '',
      Icon: getFallbackIcon(s.name, s.category),
    }));
  }, [dynamicSkills]);

  const targetResumeUrl = normalizeUrl(resumeUrl);
  const isExternalResume = isExternalUrl(targetResumeUrl);
  const projStat = parseStat(projectsCompleted, '15+');
  const expStat = parseStat(experienceYears, '1.2+');
  const heroSocials = contactLinks.filter(link => link.showInHero);

  return (
    <section id={sectionId} className={styles.panel} aria-labelledby="about-heading">
      <header className={styles.header}>

        <h2 id="about-heading" className={styles.title}>
          Hello, I’m <strong>{firstName}</strong>
        </h2>
        <p className={styles.roleLine}>
          <span>{(animatedRole || title || 'SOFTWARE DEVELOPER').toUpperCase()}</span>
          {titles && titles.length > 1 && (
            <span className={`${styles.cursor} ${!isTyping ? styles.cursorBlink : ''}`} aria-hidden="true">|</span>
          )}
        </p>
      </header>

      <p className={styles.bio}>
        {aboutDesc || shortDesc}
      </p>

      <div className={styles.metricsRow}>
        <div className={styles.metric}>
          <span className={styles.metricVal}>{projStat.num}<i>{projStat.plus}</i></span>
          <span className={styles.metricLabel}>Projects<br />Shipped</span>
        </div>
        <span className={styles.metricSep} aria-hidden="true" />
        <div className={styles.metric}>
          <span className={styles.metricVal}>{expStat.num}<i>{expStat.plus}</i></span>
          <span className={styles.metricLabel}>Years<br />Building</span>
        </div>
        <div className={styles.techPills} aria-label="Core stack">
          {displayTechnologies.map(tech => (
            <div key={tech.name} className={styles.techPill} title={`${tech.name} — ${tech.note}`}>
              {tech.iconUrl ? (
                <img src={tech.iconUrl} alt={tech.name} loading="lazy" />
              ) : (
                <tech.Icon size={16} strokeWidth={1.6} aria-hidden="true" />
              )}
              <span>{tech.name}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.actionsFooter}>
        <a
          href={targetResumeUrl || '#contact'}
          target={isExternalResume ? '_blank' : undefined}
          rel={isExternalResume ? 'noopener noreferrer' : undefined}
          className={styles.resumeBtn}
        >
          <span>{targetResumeUrl && targetResumeUrl !== '#contact' ? 'View résumé' : 'Get in touch'}</span>
          <Download size={14} aria-hidden="true" />
        </a>

        {heroSocials.length > 0 && (
          <div className={styles.socials} aria-label="Social links">
            {heroSocials.map(link => (
              <a
                key={link.type + link.value}
                href={link.href}
                target={link.external ? '_blank' : undefined}
                rel={link.external ? 'noopener noreferrer' : undefined}
                aria-label={link.label}
                title={link.label}
                className={styles.socialBtn}
              >
                <ContactIcon type={link.type} size={15} />
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
