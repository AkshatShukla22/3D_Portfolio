import React, { useState, useEffect, useMemo } from 'react';
import { getSkills } from '../../services/skillService';
import styles from './TechStackSection.module.css';

const DEFAULT_TECH_ICONS = {
  'react': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
  'react.js': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
  'javascript': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/javascript/javascript-original.svg',
  'javascript (es6+)': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/javascript/javascript-original.svg',
  'node.js': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg',
  'nodejs': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg',
  'express.js': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/express/express-original.svg',
  'express': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/express/express-original.svg',
  'mongodb': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mongodb/mongodb-original.svg',
  'html': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/html5/html5-original.svg',
  'html5': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/html5/html5-original.svg',
  'css': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/css3/css3-original.svg',
  'css3': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/css3/css3-original.svg',
  'git': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/git/git-original.svg',
  'git & github': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/git/git-original.svg',
  'github': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/github/github-original.svg',
  'postman': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postman/postman-original.svg',
  'vite': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/vitejs/vitejs-original.svg',
  'python': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg',
  'c++': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/cplusplus/cplusplus-original.svg',
  'mysql': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mysql/mysql-original.svg',
  'docker': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/docker/docker-original.svg',
  'typescript': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg',
  'redux': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/redux/redux-original.svg',
  'tailwind css': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/tailwindcss/tailwindcss-original.svg',
  'postgresql': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postgresql/postgresql-original.svg',
  'sql': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/azuresqldatabase/azuresqldatabase-original.svg',
  'pandas': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/pandas/pandas-original.svg',
  'numpy': 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/numpy/numpy-original.svg',
};

const DEFAULT_SKILLS = [
  { name: 'React', category: 'Web & Frontend', order: 1 },
  { name: 'JavaScript', category: 'Programming Languages', order: 1 },
  { name: 'Node.js', category: 'Web & Frontend', order: 2 },
  { name: 'Express.js', category: 'Web & Frontend', order: 3 },
  { name: 'HTML5', category: 'Web & Frontend', order: 4 },
  { name: 'CSS3', category: 'Web & Frontend', order: 5 },
  { name: 'Redux', category: 'Web & Frontend', order: 6 },
  { name: 'Python', category: 'Programming Languages', order: 2 },
  { name: 'C++', category: 'Programming Languages', order: 3 },
  { name: 'MongoDB', category: 'Databases & Storage', order: 1 },
  { name: 'SQL', category: 'Databases & Storage', order: 2 },
  { name: 'Git & GitHub', category: 'Tools & Environment', order: 1 },
  { name: 'Postman', category: 'Tools & Environment', order: 2 },
  { name: 'Vite', category: 'Tools & Environment', order: 3 },
];

export default function TechStackSection({ sectionId }) {
  const [skills, setSkills] = useState(DEFAULT_SKILLS);
  const [requestedCategory, setSelectedCategory] = useState(null);
  const [failedIcons, setFailedIcons] = useState({});

  useEffect(() => {
    let isMounted = true;
    const fetchSkills = async () => {
      try {
        const response = await getSkills();
        if (response.data.success && Array.isArray(response.data.data) && response.data.data.length > 0) {
          if (isMounted) setSkills(response.data.data);
        }
      } catch (err) {
        console.warn('[TechStackSection] Error fetching skills:', err.message);
      }
    };
    fetchSkills();
    return () => { isMounted = false; };
  }, []);

  const sortedCategoryGroups = useMemo(() => {
    const CANONICAL_ORDER = [
      'Programming Languages',
      'Web & Frontend',
      'Mobile Development',
      'Cloud & DevOps',
      'Databases & Storage',
      'Data Science & ML',
      'Tools & Environment',
    ];
    const groups = {};
    const orderMap = {};

    skills.forEach(skill => {
      const cat = skill.category || 'Core Technologies';
      if (!groups[cat]) {
        groups[cat] = [];
        orderMap[cat] = skill.categoryOrder || 0;
      }
      groups[cat].push(skill);
    });

    Object.keys(groups).forEach(cat => groups[cat].sort((a, b) => (a.order || 0) - (b.order || 0)));

    return Object.entries(groups).sort(([catA], [catB]) => {
      const orderA = orderMap[catA] || 0;
      const orderB = orderMap[catB] || 0;
      if (orderA && orderB && orderA !== orderB) return orderA - orderB;
      const idxA = CANONICAL_ORDER.indexOf(catA);
      const idxB = CANONICAL_ORDER.indexOf(catB);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return catA.localeCompare(catB);
    });
  }, [skills]);

  const categories = useMemo(() => ['All', ...sortedCategoryGroups.map(([cat]) => cat)], [sortedCategoryGroups]);

  const selectedCategory = categories.includes(requestedCategory)
    ? requestedCategory
    : categories[1] || 'All';

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'All') {
      return sortedCategoryGroups.flatMap(([, items]) => items);
    }
    const found = sortedCategoryGroups.find(([cat]) => cat === selectedCategory);
    return found ? found[1] : [];
  }, [selectedCategory, sortedCategoryGroups]);

  return (
    <section id={sectionId} className={styles.panel} aria-labelledby="stack-heading">
      <div className={styles.layout}>
        <aside className={styles.statementCol}>

          <h2 id="stack-heading" className={styles.displayStack}>
            <span>Tech</span>
            <strong>Stack</strong>
          </h2>
          <div className={styles.filterBar} role="tablist" aria-label="Skill categories">
            {categories.map(cat => {
              const isCurrent = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => setSelectedCategory(cat)}
                  className={`${styles.filterTab} ${isCurrent ? styles.filterTabActive : ''}`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

        </aside>

        <div className={styles.boardCol}>
          <div className={styles.creditsHead}>
            <h3>{selectedCategory === 'All' ? 'All tools' : selectedCategory}</h3>
            <span>{visibleItems.length}</span>
          </div>
          <ul key={selectedCategory} className={styles.tileGrid}>
            {visibleItems.map(skill => {
              const key = skill._id || skill.name;
              const iconSrc = skill.iconUrl || DEFAULT_TECH_ICONS[skill.name?.toLowerCase().trim()] || '';
              const showImg = Boolean(iconSrc) && !failedIcons[key];
              return (
                <li key={key} className={styles.tile}>
                  {showImg ? (
                    <img
                      src={iconSrc}
                      alt=""
                      className={styles.tileIcon}
                      loading="lazy"
                      onError={() => setFailedIcons(prev => ({ ...prev, [key]: true }))}
                    />
                  ) : (
                    <span className={styles.tileMonoBadge} aria-hidden="true">
                      {(skill.name || 'TK').replace(/[^a-zA-Z0-9+]/g, '').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span className={styles.tileName}>{skill.name}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
