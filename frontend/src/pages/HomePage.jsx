import React, { lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { useProfile } from '../context/ProfileContext';
import api from '../config/api';
import { formatExperienceEntry } from '../features/experience/experience';
import CinematicNav from '../components/layout/CinematicNav';
import CarStage from '../features/car/CarStage';
import HeroStage from '../features/car/HeroStage';
import { chapterScrollOffset, getActiveChapters, revealEnd } from '../features/car/studioStageConfig';
import styles from './HomePage.module.css';

const AboutSection = lazy(() => import('../components/sections/AboutSection'));
const ProjectsSection = lazy(() => import('../components/sections/ProjectsSection'));
const TechStackSection = lazy(() => import('../components/sections/TechStackSection'));
const EducationSection = lazy(() => import('../components/sections/EducationSection'));
const ExperienceSection = lazy(() => import('../components/sections/ExperienceSection'));
const CertificationsSection = lazy(() => import('../components/sections/CertificationsSection'));
const ContactSection = lazy(() => import('../components/sections/ContactSection'));

const HomePage = () => {
  const { firstName, lastName, title } = useProfile();

  const [certificates, setCertificates] = useState([]);
  const [experience, setExperience] = useState([]);
  const [activeShot, setActiveShot] = useState(0);
  const [activeChapterId, setActiveChapterId] = useState(() =>
    window.location.hash === '#projects' ? 'projects' : 'hero');
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = e => setReducedMotion(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadRecords(path, publish) {
      try {
        const { data } = await api.get(path, { signal: controller.signal });
        if (!controller.signal.aborted && data.success && Array.isArray(data.data)) publish(data.data);
      } catch (error) {
        if (!controller.signal.aborted) console.warn('Could not load ' + path, error.message);
      }
    }
    loadRecords('/experience', records => setExperience(records.map(formatExperienceEntry)));
    loadRecords('/certificates', setCertificates);
    return () => controller.abort();
  }, []);

  const hasCertifications = certificates.length > 0;
  const hasExperience = experience.length > 0;
  const chapters = useMemo(() => getActiveChapters({ hasExperience, hasCertifications }), [hasExperience, hasCertifications]);

  const handleChapterChange = useCallback(chapter => {
    if (chapter?.id) setActiveChapterId(chapter.id);
  }, []);

  const scrollToChapter = useCallback((chapterId, shotProgress = 0) => {
    const ch = chapters.find(c => c.id === chapterId);
    if (!ch) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.getElementById(ch.anchorId)?.scrollIntoView({ behavior: 'instant', block: 'start' });
      return;
    }
    const runway = document.querySelector('[data-runway-root="true"]');
    const viewport = runway?.firstElementChild;
    if (!runway || !viewport) return;
    const runwayTop = window.scrollY + runway.getBoundingClientRect().top;
    window.scrollTo({
      top: runwayTop + chapterScrollOffset(runway, chapterId === 'hero' ? shotProgress * revealEnd : ch.focusProgress),
      behavior: 'smooth',
    });
  }, [chapters]);


  return (
    <div className={styles.homeContainer}>
      {(activeChapterId !== 'hero' || reducedMotion) && (
        <CinematicNav chapters={chapters} activeChapterId={activeChapterId} />
      )}

      <CarStage
        chapters={chapters}
        activeChapterId={activeChapterId}
        onChapterChange={handleChapterChange}
        onShotChange={setActiveShot}
        onSelectChapter={scrollToChapter}
        reducedMotion={reducedMotion}
      >
        <HeroStage
          activeShot={activeShot}
          firstName={firstName}
          lastName={lastName}
          title={title}
          reducedMotion={reducedMotion}
          onSelectChapter={scrollToChapter}
        />
        <AboutSection active={activeChapterId === 'about'} sectionId={reducedMotion ? 'about' : undefined} />
        <ProjectsSection
          sectionId={reducedMotion ? 'projects' : undefined}
        />
        <TechStackSection
          sectionId={reducedMotion ? 'skills' : undefined}
        />
        <EducationSection
          sectionId={reducedMotion ? 'education' : undefined}
        />
        {hasExperience && (
          <ExperienceSection
            sectionId={reducedMotion ? 'experience' : undefined}
            entries={experience}
          />
        )}
        {hasCertifications && (
          <CertificationsSection
            sectionId={reducedMotion ? 'certifications' : undefined}
            certificates={certificates}
          />
        )}
        <ContactSection
          sectionId={reducedMotion ? 'contact' : undefined}
        />
      </CarStage>
    </div>
  );
};

export default HomePage;
