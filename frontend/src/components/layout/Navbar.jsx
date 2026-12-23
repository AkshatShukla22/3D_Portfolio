import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { SITE_CONFIG } from '../../config/constants';
import { useProfile } from '../../context/ProfileContext';
import styles from './Navbar.module.css';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { firstName, title } = useProfile();

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  return (
    <header className={styles.header}>
      <div className={styles.navContainer}>
        {/* 1. Name & Brand as per reference image */}
        <Link to="/" className={styles.brand} onClick={closeMenu}>
          <span className={styles.brandName}>
            {firstName.toUpperCase()}<span className={styles.brandDot}>.</span>
          </span>
          <span className={styles.brandRole}>{title.toUpperCase()}</span>
        </Link>

        {/* 2. Navigation with Royal Jewel-Pip & Luminous Glow Hover */}
        <nav className={styles.navLinks} aria-label="Main Navigation">
          {SITE_CONFIG.navLinks.map((link) => (
            <a key={link.label} href={link.path} className={styles.navLink}>
              <span className={styles.jewelPip} aria-hidden="true">✦</span>
              <span className={styles.linkGlow} aria-hidden="true"></span>
              <span className={styles.linkLabel}>{link.label}</span>
            </a>
          ))}
        </nav>

        {/* 3. Simple, Elegant "Let's Connect" Button */}
        <a href="#contact" className={styles.ctaButton}>
          <span>Let's Connect</span>
          <ArrowUpRight className={styles.ctaIcon} size={14} />
        </a>

        {/* 4. Mobile Menu Toggle */}
        <button
          type="button"
          className={styles.mobileToggle}
          onClick={toggleMenu}
          aria-label={isOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={isOpen}
        >
          {isOpen ? <X size={18} /> : <Menu size={18} />}
        </button>

        {/* 5. Mobile Drawer */}
        {isOpen && (
          <div className={styles.mobileMenu}>
            {SITE_CONFIG.navLinks.map((link) => (
              <a
                key={link.label}
                href={link.path}
                className={styles.mobileNavLink}
                onClick={closeMenu}
              >
                <span>{link.label}</span>
                <span aria-hidden="true">✦</span>
              </a>
            ))}
            <a href="#contact" className={styles.mobileCta} onClick={closeMenu}>
              <span>Let's Connect</span>
              <ArrowUpRight size={14} />
            </a>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
