import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getHeroData } from '../services/heroService';
import { SITE_CONFIG } from '../config/constants';
import { getContactLinks } from '../features/contact/contactLinks';

const ProfileContext = createContext(null);

export const ProfileProvider = ({ children }) => {
  const [profile, setProfile] = useState({
    name: SITE_CONFIG.name || 'Akshat Shukla',
    title: SITE_CONFIG.title || 'Software Developer',
    shortDesc:
      'I design and build scalable web applications with modern technologies, turning ideas into real digital experiences.',
    projectsCompleted: '15+',
    experienceYears: '1.2+',
    highlightText: 'Focused on building impactful and user-centric web experiences.',
    resumeUrl: '#contact',
    aboutDesc:
      'I’m a software developer focused on building secure, responsive, and production-ready digital products—bringing together clean interfaces, scalable APIs, and thoughtful engineering decisions.',
    contactLinks: [],
    contactFormEnabled: false,
  });
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await getHeroData();
      if (res?.success && res?.data) {
        setProfile((prev) => ({
          ...prev,
          ...res.data,
        }));
      }
    } catch (err) {
      console.warn('[ProfileContext] Falling back to default profile data:', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Derived helpers for easy formatting across components
  const firstName = (
    profile.firstName !== undefined
      ? profile.firstName
      : (profile.name || SITE_CONFIG.name || 'Akshat Shukla').trim().split(/\s+/)[0] || 'Akshat'
  ).trim();

  const lastName = (
    profile.lastName !== undefined
      ? profile.lastName
      : (profile.name || SITE_CONFIG.name || 'Akshat Shukla').trim().split(/\s+/).slice(1).join(' ') || ''
  ).trim();

  const fullName = (profile.name || `${firstName} ${lastName}`).trim();

  // Process multiple titles array with fallback
  const titlesList = React.useMemo(() => {
    let list = [];
    if (Array.isArray(profile.titles) && profile.titles.length > 0) {
      list = profile.titles.map((t) => String(t).trim()).filter(Boolean);
    } else if (profile.title) {
      list = [profile.title.trim()];
    }
    if (list.length === 0) {
      list = [SITE_CONFIG.title || 'Software Developer'];
    }
    return list;
  }, [profile.titles, profile.title]);

  const primaryTitle = titlesList[0] || SITE_CONFIG.title || 'Software Developer';

  const value = {
    contactLinks: getContactLinks(profile.contactLinks),
    contactFormEnabled: profile.contactFormEnabled === true,
    profile,
    name: fullName,
    firstName,
    lastName,
    title: primaryTitle,
    titles: titlesList,
    shortDesc: profile.shortDesc,
    projectsCompleted: profile.projectsCompleted,
    experienceYears: profile.experienceYears,
    highlightText: profile.highlightText,
    resumeUrl: profile.resumeUrl,
    aboutDesc:
      profile.aboutDesc ||
      'I’m a software developer focused on building secure, responsive, and production-ready digital products—bringing together clean interfaces, scalable APIs, and thoughtful engineering decisions.',
    loading,
    reloadProfile: fetchProfile,
  };

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
};

export const useProfile = () => {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }
  return context;
};
