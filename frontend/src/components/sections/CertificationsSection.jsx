import React, { useState, useEffect } from 'react';
import { ArrowUpRight, Award, ExternalLink, X, ZoomIn } from 'lucide-react';
import styles from './CertificationsSection.module.css';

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

export default function CertificationsSection({ sectionId, certificates = [] }) {
  const [activeLightbox, setActiveLightbox] = useState(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && activeLightbox) {
        setActiveLightbox(null);
      }
    };
    if (activeLightbox) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.classList.add('lightbox-open');
    } else {
      document.body.classList.remove('lightbox-open');
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove('lightbox-open');
    };
  }, [activeLightbox]);

  if (!Array.isArray(certificates) || certificates.length === 0) {
    return null;
  }

  return (
    <section id={sectionId} className={styles.panel} aria-labelledby="certifications-title">
      <header className={styles.header}>
        <div>

          <h2 id="certifications-title" className={styles.title}>
            Certifications<span>.</span>
          </h2>
        </div>
        <span className={styles.count}>{String(certificates.length).padStart(2, '0')} Verified</span>
      </header>

      <div className={styles.grid}>
        {certificates.map((cert, index) => {
          const imageSrc = safeLink(cert.imageUrl || cert.image);
          const isRealImage = Boolean(imageSrc);
          const href = cert.credentialUrl ? safeLink(cert.credentialUrl) : null;
          const displayIndex = String(index + 1).padStart(2, '0');

          return (
            <article key={cert._id || index} className={styles.card}>
              <div
                className={`${styles.preview} ${isRealImage ? styles.previewClickable : ''}`}
                onClick={() => isRealImage && setActiveLightbox(cert)}
                role={isRealImage ? 'button' : undefined}
                tabIndex={isRealImage ? 0 : undefined}
                onKeyDown={(e) => {
                  if (isRealImage && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setActiveLightbox(cert);
                  }
                }}
                aria-label={isRealImage ? `View full certificate: ${cert.title}` : undefined}
              >
                {isRealImage ? (
                  <>
                    <img
                      src={imageSrc}
                      alt={`${cert.title} certificate issued by ${cert.issuedBy}`}
                      loading="lazy"
                      className={styles.certImage}
                    />
                    <div className={styles.zoomOverlay} aria-hidden="true">
                      <ZoomIn size={18} />
                    </div>
                  </>
                ) : (
                  <div className={styles.specimen}>
                    <Award size={22} strokeWidth={1.3} aria-hidden="true" />
                    <span>{cert.year || displayIndex}</span>
                  </div>
                )}
              </div>

              <div className={styles.meta}>
                <p className={styles.category}>{cert.category || 'Credential'}</p>
                <h3 className={styles.certTitle}>{cert.title}</h3>
                <p className={styles.issuer}>
                  {cert.issuedBy}
                  {cert.year ? ` · ${cert.year}` : ''}
                </p>
              </div>

              {href && (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.verifyBtn}
                  aria-label={`Verify ${cert.title} credential`}
                >
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              )}
            </article>
          );
        })}
      </div>

      {activeLightbox && (
        <div
          className={styles.lightboxOverlay}
          onClick={() => setActiveLightbox(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Certificate viewer: ${activeLightbox.title}`}
        >
          <div className={styles.lightboxContainer} onClick={e => e.stopPropagation()}>
            <div className={styles.lightboxHeader}>
              <div>
                <span className={styles.lightboxBadge}>VERIFIED CREDENTIAL</span>
                <h3 className={styles.lightboxTitle}>{activeLightbox.title}</h3>
              </div>
              <div className={styles.lightboxActions}>
                {activeLightbox.credentialUrl && (
                  <a
                    href={safeLink(activeLightbox.credentialUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.lightboxVerifyBtn}
                  >
                    <span>Verify</span>
                    <ExternalLink size={13} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setActiveLightbox(null)}
                  className={styles.lightboxCloseBtn}
                  aria-label="Close certificate preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className={styles.lightboxImageWrapper}>
              <img
                src={safeLink(activeLightbox.imageUrl || activeLightbox.image)}
                alt={`${activeLightbox.title} full certificate`}
                className={styles.lightboxImg}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
