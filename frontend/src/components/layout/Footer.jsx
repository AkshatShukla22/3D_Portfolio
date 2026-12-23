import React, { useEffect, useRef } from 'react';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { useProfile } from '../../context/ProfileContext';
import styles from './Footer.module.css';
import ContactIcon from '../../features/contact/ContactIcon';

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const { name, firstName, lastName, title, contactLinks } = useProfile();
  const footerLinks = contactLinks.filter(link => link.showInFooter !== false);
  const wordmarkRef = useRef(null);
  useEffect(() => {
    const wordmark = wordmarkRef.current;
    const observer = new IntersectionObserver(([entry]) => {
      wordmark.dataset.visible = String(entry.isIntersecting);
    });
    observer.observe(wordmark);
    return () => observer.disconnect();
  }, []);
  const backToTop = () => window.scrollTo({
    top: 0,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });

  return (
    <footer id="footer" className={styles.footer}>
      <div className={styles.footerContainer}>
        <div className={styles.topSection}>
          <p className={styles.closingNote}>Portfolio</p>
          <button type="button" className={styles.backToTop} onClick={backToTop}><span>Back to top</span><ArrowUp size={20} aria-hidden="true" /></button>
        </div>
        <div className={styles.editorialLayout}>
          <div className={styles.colophon}>
            <p ref={wordmarkRef} className={styles.wordmark} data-scroll-reveal data-reveal-direction="up" aria-label={name}>
              <span aria-hidden="true">{firstName}</span><span className={styles.surname} aria-hidden="true">{lastName}<span className={styles.namePeriod}>.</span></span>
            </p>
            <p className={styles.role}>{title}</p>
          </div>
          <div className={styles.detailsRow}>
            {footerLinks.length > 0 && <span className={styles.linksLabel}>Elsewhere</span>}
            <nav className={styles.linksList} aria-label="Footer social links">
              {footerLinks.map(link => <a key={link.type + link.value} href={link.href} target={link.external ? '_blank' : undefined} rel={link.external ? 'noopener noreferrer' : undefined} className={styles.linkItem}><span className={styles.linkLabel}><ContactIcon type={link.type} size={17} />{link.label}</span><ArrowUpRight size={14} aria-hidden="true" /></a>)}
            </nav>
          </div>
        </div>
        <div className={styles.bottomSection}><span>© {currentYear} {name}</span></div>
      </div>
    </footer>
  );
};

export default Footer;
