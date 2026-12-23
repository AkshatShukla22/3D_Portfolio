import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, ExternalLink, Smartphone } from 'lucide-react';
import api from '../../config/api';
import styles from './ProjectsSection.module.css';

function GithubIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

function safeLink(value) {
  if (typeof value !== 'string') return undefined;
  if (/^\/(?!\/)[^\\]*$/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? value : undefined;
  } catch {
    return undefined;
  }
}

const DEFAULT_PROJECTS = [
  {
    _id: 'drivedeal',
    title: 'DriveDeal',
    slug: 'drivedeal',
    category: 'Full Stack Platform',
    shortDescription:
      'High-performance automotive marketplace and inventory system engineered with real-time listings, multi-filter search aggregation, and secure booking pipelines.',
    technologies: ['React', 'Node.js', 'Express', 'MongoDB', 'Cloudinary'],
    liveUrl: 'https://drivedeal.vercel.app',
    githubUrl: 'https://github.com/akshatshukla',
  },
  {
    _id: 'aitopedia',
    title: 'AITopedia',
    slug: 'aitopedia',
    category: 'AI Knowledge Hub',
    shortDescription:
      'Curated intelligence directory aggregating cutting-edge AI utilities with algorithmic categorization, dynamic search indexing, and content curation.',
    technologies: ['MERN Stack', 'RESTful API', 'JWT', 'Responsive Design'],
    liveUrl: 'https://aitopedia.vercel.app',
    githubUrl: 'https://github.com/akshatshukla',
  },
  {
    _id: 'respawn-hub',
    title: 'Respawn Hub',
    slug: 'respawn-hub',
    category: 'Esports & Community Portal',
    shortDescription:
      'Community and tournament coordination platform crafted for competitive gaming collectives, featuring roster management and live match brackets.',
    technologies: ['React', 'Node.js', 'Express', 'MongoDB'],
    liveUrl: 'https://respawnhub.vercel.app',
    githubUrl: 'https://github.com/akshatshukla',
  },
  {
    _id: 'medicare',
    title: 'Medicare',
    slug: 'medicare',
    category: 'Healthcare Management',
    shortDescription:
      'Patient consultation scheduling and electronic health records management platform built with granular access control and strict data privacy protocols.',
    technologies: ['MERN Stack', 'Role-Based Auth', 'REST API', 'Sharp'],
    liveUrl: 'https://medicare-portal.vercel.app',
    githubUrl: 'https://github.com/akshatshukla',
  },
];

let lastProjects;

function revealTab(tab) {
  const strip = tab?.parentElement;
  if (!strip || strip.scrollWidth <= strip.clientWidth) return;
  const bounds = strip.getBoundingClientRect();
  const selected = tab.getBoundingClientRect();
  const offset = Math.min(0, selected.left - bounds.left) + Math.max(0, selected.right - bounds.right);
  strip.scrollBy({ left: offset, behavior: 'instant' });
}

function coverSource(project) {
  return project.imageUrl || project.images?.[0]?.url;
}

function ProjectThumbnail({ source }) {
  if (!source) return null;
  return (
    <img key={source} src={source} alt="" loading="lazy" decoding="async"
      onError={event => { event.currentTarget.hidden = true; }} />
  );
}

function ProjectCover({ project, index, active, onMeasure }) {
  const source = coverSource(project);
  const [loadedSource, setLoadedSource] = useState(null);

  return (
    <div className={styles.frame} data-active={active} aria-hidden="true">
      <div className={styles.poster}>
        <span>{String(index + 1).padStart(2, '0')}</span>
        <em>{project.title}</em>
      </div>
      {source && (
        <img
          key={source}
          src={source}
          alt=""
          loading={active ? 'eager' : 'lazy'}
          decoding="async"
          data-loaded={loadedSource === source}
          onLoad={({ currentTarget: image }) => {
            onMeasure(source, image.naturalWidth / image.naturalHeight);
            setLoadedSource(source);
          }}
          onError={() => setLoadedSource(null)}
        />
      )}
    </div>
  );
}

export default function ProjectsSection({ sectionId }) {
  const selectors = useRef([]);
  const { search } = useLocation();
  const [projects, setProjects] = useState(() => lastProjects || DEFAULT_PROJECTS);
  const [selection, setSelection] = useState(() => new URLSearchParams(search).get('project'));
  const [coverRatios, setCoverRatios] = useState({});
  const measureCover = (source, ratio) => {
    setCoverRatios(previous => previous[source] === ratio ? previous : { ...previous, [source]: ratio });
  };
  const restoreFocus = useRef(selection);

  useEffect(() => {
    let isMounted = true;
    const fetchProjects = async () => {
      try {
        const response = await api.get('/projects');
        if (response.data.success && Array.isArray(response.data.data) && response.data.data.length > 0) {
          if (isMounted) {
            lastProjects = response.data.data;
            setProjects(lastProjects);
          }
        }
      } catch (err) {
        console.warn('[ProjectsSection] Error fetching projects from database:', err.message);
      }
    };
    fetchProjects();
    return () => { isMounted = false; };
  }, []);

  const total = projects.length;
  const safeIdx = Math.max(0, projects.findIndex(project => (project.slug || project._id) === selection));
  const activeProject = projects[safeIdx];
  useEffect(() => {
    if (!restoreFocus.current || restoreFocus.current !== (activeProject?.slug || activeProject?._id)) return;
    const tab = selectors.current[safeIdx];
    revealTab(tab);
    tab?.focus({ preventScroll: true });
    restoreFocus.current = null;
  }, [activeProject, safeIdx]);

  if (!activeProject) return null;

  const selectProject = (nextIndex) => {
    const next = (nextIndex + total) % total;
    if (next === safeIdx) return;
    setSelection(projects[next].slug || projects[next]._id);
    revealTab(selectors.current[next]);
  };

  const handleSelectorKey = (event, index) => {
    const targets = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: total - 1 };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const target = targets[event.key];
    selectProject(target);
    selectors.current[(target + total) % total]?.focus({ preventScroll: true });
  };

  const slug = activeProject.slug || activeProject._id;
  const projectDetailUrl = `/project/${encodeURIComponent(slug)}`;
  const rememberSelection = event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const returnUrl = new URL(window.location.href);
    returnUrl.searchParams.set('project', slug);
    returnUrl.hash = 'projects';
    // Annotate this history entry so native Back also restores the filmstrip and chapter.
    window.history.replaceState(window.history.state, '', returnUrl);
  };
  const studyLink = {
    to: projectDetailUrl,
    state: { project: activeProject, fromPortfolio: true },
    viewTransition: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    onClick: rememberSelection,
  };
  const liveLink = safeLink(activeProject.liveUrl);
  const appLink = safeLink(activeProject.appUrl);
  const githubLink = safeLink(activeProject.githubUrl);

  return (
    <section id={sectionId} className={styles.panel} aria-labelledby="projects-heading">
      <header className={styles.index}>
        <h2 id="projects-heading" className={styles.title}>Selected <em>work</em></h2>
        {total > 1 && (
          <div className={styles.transport}>
            <div className={styles.selectorStrip} role="tablist" aria-label="Select a project">
              {projects.map((project, index) => (
                <button
                  key={project._id || project.slug || index}
                  ref={element => { selectors.current[index] = element; }}
                  id={'project-tab-' + index}
                  className={styles.selector}
                  style={{ aspectRatio: coverRatios[coverSource(project)] || 1400 / 788 }}
                  type="button"
                  role="tab"
                  aria-label={project.title}
                  aria-controls="project-feature"
                  aria-selected={index === safeIdx}
                  tabIndex={index === safeIdx ? 0 : -1}
                  onClick={() => selectProject(index)}
                  onKeyDown={event => handleSelectorKey(event, index)}
                  title={project.title}
                >
                  <ProjectThumbnail source={coverSource(project)} />
                  <span>{String(index + 1).padStart(2, '0')}</span>
                </button>
              ))}
            </div>
            <div className={styles.stepper}>
              <button type="button" aria-label="Previous project" onClick={() => selectProject(safeIdx - 1)}>
                <ArrowLeft size={17} />
              </button>
              <button type="button" aria-label="Next project" onClick={() => selectProject(safeIdx + 1)}>
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        )}
      </header>

      <article
        id="project-feature"
        className={styles.feature}
        role={total > 1 ? 'tabpanel' : undefined}
        aria-labelledby={total > 1 ? 'project-tab-' + safeIdx : 'featured-project-title'}
      >
        <div className={styles.mediaSlot}>
          <Link {...studyLink} className={styles.screen} aria-label={'Open case study for ' + activeProject.title}
            style={{ '--cover-ratio': coverRatios[coverSource(activeProject)] || 1400 / 788 }}>
            {projects.map((project, index) => (
              <ProjectCover
                key={project._id || project.slug || index}
                project={project}
                index={index}
                active={index === safeIdx}
                onMeasure={measureCover}
              />
            ))}
          </Link>
        </div>

        <div className={styles.headingStack}>
          {projects.map((project, index) => (
            <div
              key={project._id || project.slug || index}
              className={styles.caption}
              data-active={index === safeIdx}
              aria-hidden={index !== safeIdx}
            >
              <p className={styles.category}>{project.category}</p>
              <h3 id={index === safeIdx ? 'featured-project-title' : undefined} className={styles.projectTitle}>
                {project.title}
              </h3>
            </div>
          ))}
        </div>

        <div className={styles.captionStack}>
          {projects.map((project, index) => (
            <div
              key={project._id || project.slug || index}
              className={styles.caption}
              data-active={index === safeIdx}
              aria-hidden={index !== safeIdx}
            >
              <p className={styles.summary}>{project.shortDescription || project.description}</p>
              {Array.isArray(project.technologies) && project.technologies.length > 0 && (
                <ul className={styles.technologies} aria-label="Technologies">
                  {project.technologies.slice(0, 6).map(tech => <li key={tech}>{tech}</li>)}
                </ul>
              )}
            </div>
          ))}
        </div>

        <div className={styles.actions}>
          <Link className={styles.caseStudy} {...studyLink}>
            View case study <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
          <div className={styles.externalLinks}>
            {liveLink && <a href={liveLink} target="_blank" rel="noopener noreferrer" aria-label={'Live site for ' + activeProject.title} title="Live site"><ExternalLink size={17} /></a>}
            {appLink && <a href={appLink} target="_blank" rel="noopener noreferrer" aria-label={'Mobile app for ' + activeProject.title} title="Mobile app"><Smartphone size={17} /></a>}
            {githubLink && <a href={githubLink} target="_blank" rel="noopener noreferrer" aria-label={'Source code for ' + activeProject.title} title="Source code"><GithubIcon size={17} /></a>}
          </div>
        </div>
      </article>
    </section>
  );
}
