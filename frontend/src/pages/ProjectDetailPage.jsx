import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import api from '../config/api';
import styles from './ProjectDetailPage.module.css';

function externalUrl(value) {
  if (typeof value !== 'string') return undefined;
  if (/^\/(?!\/)[^\\]*$/.test(value)) return value;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? value : undefined;
  } catch {
    return undefined;
  }
}

function ProjectGallery({ images, title }) {
  const [index, setIndex] = useState(0);
  const [readyUrl, setReadyUrl] = useState('');
  const [failedUrl, setFailedUrl] = useState('');
  const dialog = useRef(null);
  const active = images[index] || images[0];
  const move = offset => setIndex(current => (current + offset + images.length) % images.length);
  const hasSequence = images.length > 1;
  const caption = active.caption && !/\.(png|jpe?g|webp|avif)(\?.*)?$/i.test(active.caption) ? active.caption : '';
  const counter = String(index + 1).padStart(2, '0') + ' / ' + String(images.length).padStart(2, '0');

  return (
    <figure className={styles.gallery} aria-label={title + ' gallery'}>
      <button className={styles.screen} type="button" aria-label="Enlarge project screenshot"
        disabled={failedUrl === active.url}
        onClick={() => dialog.current.showModal()}>
        <span aria-hidden="true" className={styles.coverType}>{title}</span>
        <img key={active.url} src={active.url} alt={caption || title + ' screenshot ' + (index + 1)}
          fetchPriority="high" data-ready={readyUrl === active.url}
          onLoad={() => { setReadyUrl(active.url); setFailedUrl(''); }}
          onError={() => setFailedUrl(active.url)} />
        <span className={styles.expand}><Maximize2 size={17} /></span>
      </button>
      {(hasSequence || caption) && <figcaption className={styles.galleryCaption}>
        <span aria-live="polite">{caption || 'Project screens'}</span>
        {hasSequence && <span>{counter}</span>}
      </figcaption>}
      {hasSequence && <div className={styles.strip} role="group" aria-label="Project screenshots">
        {images.map((image, i) => (
          <button key={image.url} type="button" aria-label={'View screenshot ' + (i + 1)}
            aria-pressed={index === i} onClick={() => setIndex(i)}>
            <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <img src={image.url} alt="" loading="lazy" decoding="async" onError={e => { e.currentTarget.hidden = true; }} />
          </button>
        ))}
      </div>}
      <dialog className={styles.dialog} ref={dialog} aria-label={title + ' image viewer'}
        onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}
        onKeyDown={e => {
          if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
        }}>
        <div className={styles.viewerBar}>
          <span>{title}</span>
          <button aria-label="Close image preview" onClick={() => dialog.current.close()}><X size={20} /></button>
        </div>
        <img className={styles.fullImage} src={active.url} alt={caption || title + ' full preview'} />
        {hasSequence && <div className={styles.viewerControls}>
          <button aria-label="Previous image" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
          <span>{counter}</span>
          <button aria-label="Next image" onClick={() => move(1)}><ChevronRight size={20} /></button>
        </div>}
      </dialog>
    </figure>
  );
}

export default function ProjectDetailPage() {
  const { slug } = useParams();
  return <CaseStudy key={slug} slug={slug} />;
}

function CaseStudy({ slug }) {
  const location = useLocation();
  const navigate = useNavigate();
  const preview = location.state?.project;
  const [project, setProject] = useState(() => [preview?.slug, preview?._id].includes(slug) ? preview : null);
  const [error, setError] = useState('');
  const heading = useRef(null);

  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, []);
  useEffect(() => {
    const controller = new AbortController();
    api.get('/projects/' + encodeURIComponent(slug), { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data.success && data.data) setProject(data.data);
        else setError('Project unavailable');
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err.response?.status === 404 ? 'Project not found' : 'Unable to load this project');
      });
    return () => controller.abort();
  }, [slug]);
  const title = project?.title;
  useEffect(() => {
    if (!title || error) return;
    const original = document.title;
    document.title = title + ' · ' + original;
    heading.current?.focus({ preventScroll: true });
    return () => { document.title = original; };
  }, [title, error]);

  const backLink = (
    <Link to={'/?project=' + encodeURIComponent(project?.slug || slug) + '#projects'} className={styles.back}
      viewTransition={!matchMedia('(prefers-reduced-motion: reduce)').matches}
      onClick={event => {
        if (location.state?.fromPortfolio && window.history.state?.idx > 0 && event.button === 0 &&
          !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
          event.preventDefault();
          navigate(-1);
        }
      }}>
      <ArrowLeft size={16} /> Selected work
    </Link>
  );

  if (!project || error) {
    return <article className={styles.page}><div className={styles.shell}>
      <nav className={styles.nav}>{backLink}</nav>
      <div className={styles.status} role="status">{error || 'Loading project…'}</div>
    </div></article>;
  }

  const images = (project.images || []).filter(image => image?.url);
  if (project.imageUrl && images[0]?.url !== project.imageUrl) images.unshift({ url: project.imageUrl });
  const gallery = images.filter((image, i) => images.findIndex(item => item.url === image.url) === i);
  const links = [[project.liveUrl, 'Visit website'], [project.appUrl, 'Open app'], [project.githubUrl, 'Source code']]
    .map(([url, label]) => ({ url: externalUrl(url), label })).filter(link => link.url);
  const narrative = project.longDescription || project.description;
  const points = (project.points || []).filter(Boolean);
  const tech = (project.technologies || []).filter(Boolean);
  return (
    <article className={styles.page} data-case-study>
      <div className={styles.shell}>
        <nav className={styles.nav} aria-label="Project navigation">{backLink}<span>Case study</span></nav>
        <div className={styles.hero} data-gallery={Boolean(gallery.length)}>
          <header className={styles.intro}>
            {project.category && <p className={styles.category}>{project.category}</p>}
            <h1 className={styles.title} ref={heading} tabIndex={-1}>{title}</h1>
            {project.shortDescription && <p className={styles.summary}>{project.shortDescription}</p>}
            {links.length > 0 && <div className={styles.links}>
              {links.map((link, index) => <a key={link.label} className={index === 0 ? styles.primaryLink : undefined} href={link.url} target="_blank" rel="noopener noreferrer">
                {link.label}<ArrowUpRight size={16} />
              </a>)}
            </div>}
          </header>
          {gallery.length > 0 && <ProjectGallery images={gallery} title={title} />}
        </div>
        <div className={styles.details}>
          <div className={styles.story}>
            {narrative && narrative !== project.shortDescription && <section>
              <h2>Overview</h2><p className={styles.narrative}>{narrative}</p>
            </section>}
            {points.length > 0 && <section><h2>Project highlights</h2>
              <ul className={styles.highlights}>{points.map((point, i) => <li key={i}>{point}</li>)}</ul>
            </section>}
          </div>
          {tech.length > 0 && <aside className={styles.stack} aria-label="Technology stack">
            <h2>Built with</h2><ul>{tech.map(item => <li key={item}>{item}</li>)}</ul>
          </aside>}
        </div>
        <nav className={styles.end} aria-label="Return to portfolio">{backLink}</nav>
      </div>
    </article>
  );
}
