import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Eye, EyeOff, Lock, Plus, Trash2, ShieldCheck, Mail, FolderGit2, LogOut, X, GripVertical, ChevronUp, ChevronDown, UploadCloud, RefreshCw, Image, Info, LayoutDashboard, ExternalLink, Smartphone, Layers, Check, Edit3, Award, AlertTriangle, BriefcaseBusiness } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useProfile } from '../context/ProfileContext';
import api from '../config/api';
import { normalizeUrl } from '../utils/helpers';
import { prepareProjectImage } from '../utils/prepareProjectImage';
import styles from './AdminPage.module.css';
import ContactSettings from '../features/contact/ContactSettings';
import EducationManagement from '../features/education/EducationManagement';
import ExperienceManagement from '../features/experience/ExperienceManagement';
import { GraduationCap } from 'lucide-react';

// Standard Curated IT Skill Categories for the dropdown
const TECH_CATEGORIES = [
  'Programming Languages',
  'Web & Frontend',
  'Mobile Development',
  'Cloud & DevOps',
  'Databases & Storage',
  'Data Science & ML',
  'Tools & Environment',
  'Frontend Craft',
  'Backend Architecture',
  'Frameworks & Libraries',
  'Standards & Tooling',
  'AI & Machine Learning',
  'Testing & QA',
  'UI/UX & Design',
  'Other / Custom',
];

const AdminPage = () => {
  const toast = useToast();
  const { reloadProfile } = useProfile();

  // Authentication states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard states
  const [activeTab, setActiveTab] = useState('hero');
  const [projects, setProjects] = useState([]);
  const [messages, setMessages] = useState([]);
  const [skills, setSkills] = useState([]);
  const [skillsLoading, setSkillsLoading] = useState(false);
  const [certificates, setCertificates] = useState([]);
  const [certsLoading, setCertsLoading] = useState(false);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [editingCert, setEditingCert] = useState(null);
  const [certForm, setCertForm] = useState({
    title: '',
    issuedBy: '',
    category: 'Credential',
    year: '',
    credentialUrl: '',
    imageUrl: '',
    order: 0,
  });
  const [pendingCertFile, setPendingCertFile] = useState(null);
  const [pendingCertPreview, setPendingCertPreview] = useState(null);
  const [certSaving, setCertSaving] = useState(false);
  const [certDragOver, setCertDragOver] = useState(false);
  const [draggedCertIndex, setDraggedCertIndex] = useState(null);
  const [dragOverCertIndex, setDragOverCertIndex] = useState(null);
  const certFileInputRef = useRef(null);
  const [dataLoading, setDataLoading] = useState(false);

  // Hero section form state
  const [heroForm, setHeroForm] = useState({
    firstName: '',
    lastName: '',
    name: '',
    title: '',
    titles: ['SOFTWARE DEVELOPER'],
    shortDesc: '',
    projectsCompleted: '',
    experienceYears: '',
    highlightText: '',
    resumeUrl: '',
    aboutDesc: '',
  });
  const [newTitleInput, setNewTitleInput] = useState('');
  const [draggedTitleIndex, setDraggedTitleIndex] = useState(null);
  const [dragOverTitleIndex, setDragOverTitleIndex] = useState(null);

  const [heroSaving, setHeroSaving] = useState(false);

  // Dynamic Project management state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectSaving, setProjectSaving] = useState(false);
  const [projectUploadProgress, setProjectUploadProgress] = useState('');
  const [projectForm, setProjectForm] = useState({
    title: '',
    category: '',
    slug: '',
    shortDescription: '',
    longDescription: '',
    technologies: '',
    liveUrl: '',
    appUrl: '',
    githubUrl: '',
    order: 0,
    points: [],
  });
  const [newPointInput, setNewPointInput] = useState('');
  const [projectImages, setProjectImages] = useState([]);
  const [draggedProjectIndex, setDraggedProjectIndex] = useState(null);
  const [dragOverProjectIndex, setDragOverProjectIndex] = useState(null);
  const [draggedImageIndex, setDraggedImageIndex] = useState(null);
  const [dragOverImageIndex, setDragOverImageIndex] = useState(null);
  const [imagesDropzoneActive, setImagesDropzoneActive] = useState(false);
  const projectImagesFileInputRef = useRef(null);

  // Tech Stack state & modals
  const [isSkillModalOpen, setIsSkillModalOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState(null);
  const [skillForm, setSkillForm] = useState({
    name: '',
    category: 'Frontend Craft',
    customCategory: '',
    order: 0,
    iconUrl: '',
    showInAbout: false,
    aboutSubtitle: '',
  });
  const [pendingSkillIconFile, setPendingSkillIconFile] = useState(null);
  const [pendingSkillIconPreview, setPendingSkillIconPreview] = useState(null);
  const [removeSkillIcon, setRemoveSkillIcon] = useState(false);
  const [skillSaving, setSkillSaving] = useState(false);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('ALL');
  const skillIconInputRef = useRef(null);

  // Tech Stack Two-Level Drag & Drop states
  const [draggedCategoryIndex, setDraggedCategoryIndex] = useState(null);
  const [dragOverCategoryIndex, setDragOverCategoryIndex] = useState(null);
  const [draggedSkillId, setDraggedSkillId] = useState(null);
  const [dragOverSkillId, setDragOverSkillId] = useState(null);
  const [draggedSkillCategory, setDraggedSkillCategory] = useState(null);

  // Custom Destructive Confirmation Dialog State
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    itemName: '',
    confirmLabel: 'Delete',
    onConfirm: null,
  });

  const openConfirmDialog = ({ title, message, itemName, confirmLabel, onConfirm }) => {
    setConfirmDialog({
      isOpen: true,
      title: title || 'Confirm Deletion',
      message: message || 'Are you sure you want to proceed?',
      itemName: itemName || '',
      confirmLabel: confirmLabel || 'Delete',
      onConfirm,
    });
  };

  const closeConfirmDialog = () => {
    setConfirmDialog((prev) => ({ ...prev, isOpen: false, onConfirm: null }));
  };

  // Close confirmation modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && confirmDialog.isOpen) {
        closeConfirmDialog();
      }
    };
    if (confirmDialog.isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [confirmDialog.isOpen]);

  // Verify existing token on initial load
  useEffect(() => {
    const verifyExistingToken = async () => {
      const token = localStorage.getItem('portfolio_admin_token');
      const expiry = localStorage.getItem('portfolio_admin_token_expiry');

      if (!token) return;

      if (expiry && Date.now() > Number(expiry)) {
        handleLogout();
        return;
      }

      try {
        const response = await api.get('/auth/verify-session');
        if (response.data.success) {
          setIsAuthenticated(true);
        } else {
          handleLogout();
        }
      } catch {
        handleLogout();
      }
    };

    verifyExistingToken();
  }, []);

  // Fetch admin data once authenticated
  useEffect(() => {
    if (isAuthenticated) {
      fetchAdminData();
    }
  }, [isAuthenticated]);

  const fetchAdminData = async () => {
    setDataLoading(true);
    try {
      const [projRes, msgRes, heroRes, skillRes, certRes] = await Promise.allSettled([
        api.get('/projects'),
        api.get('/contact'),
        api.get('/hero'),
        api.get('/skills'),
        api.get('/certificates'),
      ]);

      if (projRes.status === 'fulfilled' && projRes.value.data.success) {
        setProjects(projRes.value.data.data);
      }
      if (msgRes.status === 'fulfilled' && msgRes.value.data.success) {
        setMessages(msgRes.value.data.data);
      }
      if (skillRes.status === 'fulfilled' && skillRes.value.data.success) {
        setSkills(skillRes.value.data.data);
      }
      if (certRes.status === 'fulfilled' && certRes.value.data.success) {
        setCertificates(certRes.value.data.data);
      }
      if (heroRes.status === 'fulfilled' && heroRes.value.data.success) {
        const h = heroRes.value.data.data;
        const fetchedTitles =
          Array.isArray(h.titles) && h.titles.length > 0
            ? h.titles
            : [h.title || 'SOFTWARE DEVELOPER'];

        const rawName = (h.name || '').trim();
        const rawNameParts = rawName.split(/\s+/);
        const resolvedFirstName =
          h.firstName !== undefined ? h.firstName : rawNameParts[0] || '';
        const resolvedLastName =
          h.lastName !== undefined ? h.lastName : rawNameParts.slice(1).join(' ') || '';

        setHeroForm({
          firstName: resolvedFirstName,
          lastName: resolvedLastName,
          name: `${resolvedFirstName} ${resolvedLastName}`.trim(),
          title: fetchedTitles[0] || 'SOFTWARE DEVELOPER',
          titles: fetchedTitles,
          shortDesc: h.shortDesc || '',
          projectsCompleted: h.projectsCompleted || '',
          experienceYears: h.experienceYears || '',
          highlightText: h.highlightText || '',
          resumeUrl: h.resumeUrl || '',
          aboutDesc: h.aboutDesc || '',
        });
      }
    } catch (err) {
      console.error('[Admin Data Fetch Error]', err);
    } finally {
      setDataLoading(false);
    }
  };

  // Submit master password to backend for bcrypt verification & 24h JWT issuance
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!password.trim()) {
      toast.error('Please enter the master password');
      return;
    }

    setAuthLoading(true);

    try {
      const response = await api.post('/auth/admin-login', { password });

      if (response.data.success && response.data.token) {
        const token = response.data.token;
        const expiresInMs = 24 * 60 * 60 * 1000; // 24 Hours
        const expiryTime = Date.now() + expiresInMs;

        localStorage.setItem('portfolio_admin_token', token);
        localStorage.setItem('portfolio_admin_token_expiry', String(expiryTime));

        setIsAuthenticated(true);
        setPassword('');
        toast.success('Access granted. Welcome to the Control Archive.');
      }
    } catch (err) {
      const message =
        err.response?.data?.message || 'Authentication failed: Invalid credentials';
      toast.error(message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('portfolio_admin_token');
    localStorage.removeItem('portfolio_admin_token_expiry');
    setIsAuthenticated(false);
    setProjects([]);
    setMessages([]);
    setSkills([]);
    setCertificates([]);
    toast.info('Session ended. Administrator logged out.');
  };

  // Tech Stack Handlers
  const reloadSkills = async () => {
    try {
      setSkillsLoading(true);
      const res = await api.get('/skills');
      if (res.data.success) {
        setSkills(res.data.data);
      }
    } catch (err) {
      console.error('[Admin Skills Fetch Error]', err);
    } finally {
      setSkillsLoading(false);
    }
  };

  const handleOpenAddSkill = () => {
    setEditingSkill(null);
    setSkillForm({
      name: '',
      category: 'Frontend Craft',
      customCategory: '',
      order: skills.length + 1,
      iconUrl: '',
      showInAbout: false,
      aboutSubtitle: '',
    });
    setPendingSkillIconFile(null);
    if (pendingSkillIconPreview) URL.revokeObjectURL(pendingSkillIconPreview);
    setPendingSkillIconPreview(null);
    setRemoveSkillIcon(false);
    setIsCategoryDropdownOpen(false);
    setIsSkillModalOpen(true);
  };

  const handleOpenEditSkill = (skill) => {
    setEditingSkill(skill);
    const isStandard = TECH_CATEGORIES.slice(0, -1).includes(skill.category);
    setSkillForm({
      name: skill.name,
      category: isStandard ? skill.category : 'Other / Custom',
      customCategory: isStandard ? '' : skill.category,
      order: skill.order || 0,
      iconUrl: skill.iconUrl || '',
      showInAbout: Boolean(skill.showInAbout),
      aboutSubtitle: skill.aboutSubtitle || '',
    });
    setPendingSkillIconFile(null);
    if (pendingSkillIconPreview) URL.revokeObjectURL(pendingSkillIconPreview);
    setPendingSkillIconPreview(null);
    setRemoveSkillIcon(false);
    setIsCategoryDropdownOpen(false);
    setIsSkillModalOpen(true);
  };

  const handleSkillIconChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (PNG, SVG, WEBP, or JPG).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be under 5MB.');
      return;
    }

    if (pendingSkillIconPreview) {
      URL.revokeObjectURL(pendingSkillIconPreview);
    }

    setPendingSkillIconFile(file);
    setPendingSkillIconPreview(URL.createObjectURL(file));
    setRemoveSkillIcon(false);
    toast.info('Skill icon selected (1:1 ratio). Click "Save Skill" to upload and apply.');
  };

  const handleRemoveSkillIcon = () => {
    if (pendingSkillIconPreview) {
      URL.revokeObjectURL(pendingSkillIconPreview);
    }
    setPendingSkillIconFile(null);
    setPendingSkillIconPreview(null);
    setRemoveSkillIcon(true);
    setSkillForm((prev) => ({ ...prev, iconUrl: '' }));
  };

  const handleSaveSkill = async (e) => {
    e.preventDefault();
    if (!skillForm.name.trim()) {
      toast.error('Skill name is required.');
      return;
    }

    const finalCategory =
      skillForm.category === 'Other / Custom'
        ? (skillForm.customCategory.trim() || 'Custom Tools')
        : skillForm.category;

    setSkillSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', skillForm.name.trim());
      formData.append('category', finalCategory);
      formData.append('order', skillForm.order || 0);
      formData.append('showInAbout', skillForm.showInAbout ? 'true' : 'false');
      formData.append('aboutSubtitle', (skillForm.aboutSubtitle || '').trim());

      if (pendingSkillIconFile) {
        formData.append('icon', pendingSkillIconFile);
      } else if (removeSkillIcon) {
        formData.append('removeIcon', 'true');
      } else if (skillForm.iconUrl) {
        formData.append('iconUrl', skillForm.iconUrl.trim());
      }

      let res;
      if (editingSkill) {
        res = await api.put(`/skills/${editingSkill._id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        res = await api.post('/skills', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      if (res.data.success) {
        toast.success(
          editingSkill
            ? `Updated "${skillForm.name}" successfully!`
            : `Added "${skillForm.name}" to ${finalCategory}!`
        );
        setIsSkillModalOpen(false);
        if (pendingSkillIconPreview) {
          URL.revokeObjectURL(pendingSkillIconPreview);
        }
        setPendingSkillIconFile(null);
        setPendingSkillIconPreview(null);
        await reloadSkills();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save skill.');
    } finally {
      setSkillSaving(false);
    }
  };

  const executeDeleteSkill = async (id, name) => {
    try {
      const res = await api.delete(`/skills/${id}`);
      if (res.data.success) {
        setSkills((prev) => prev.filter((s) => s._id !== id));
        toast.success(`Removed "${name}" from Tech Stack.`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete skill.');
    }
  };

  // Certificate Handlers
  const reloadCertificates = async () => {
    try {
      setCertsLoading(true);
      const res = await api.get('/certificates');
      if (res.data.success) {
        setCertificates(res.data.data);
      }
    } catch (err) {
      console.error('[Admin Certificates Fetch Error]', err);
    } finally {
      setCertsLoading(false);
    }
  };

  const handleOpenAddCert = () => {
    setEditingCert(null);
    setCertForm({
      title: '',
      issuedBy: '',
      category: 'Credential',
      year: new Date().getFullYear().toString(),
      credentialUrl: '',
      imageUrl: '',
      order: certificates.length + 1,
    });
    setPendingCertFile(null);
    if (pendingCertPreview) URL.revokeObjectURL(pendingCertPreview);
    setPendingCertPreview(null);
    setIsCertModalOpen(true);
  };

  const handleOpenEditCert = (cert) => {
    setEditingCert(cert);
    setCertForm({
      title: cert.title,
      issuedBy: cert.issuedBy,
      category: cert.category || 'Credential',
      year: cert.year || '',
      credentialUrl: cert.credentialUrl || '',
      imageUrl: cert.imageUrl || '',
      order: cert.order || 0,
    });
    setPendingCertFile(null);
    if (pendingCertPreview) URL.revokeObjectURL(pendingCertPreview);
    setPendingCertPreview(null);
    setIsCertModalOpen(true);
  };

  const handleCertFileSelect = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (PNG, JPG, or WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be under 5MB.');
      return;
    }
    if (pendingCertPreview) URL.revokeObjectURL(pendingCertPreview);
    setPendingCertFile(file);
    setPendingCertPreview(URL.createObjectURL(file));
    toast.info('Certificate image selected. Click "Save Certificate" to upload.');
  };

  const handleSaveCert = async (e) => {
    e.preventDefault();
    if (!certForm.title.trim()) {
      toast.error('Certificate title is required.');
      return;
    }
    if (!certForm.issuedBy.trim()) {
      toast.error('Issuing organization is required.');
      return;
    }
    if (!editingCert && !pendingCertFile && !certForm.imageUrl) {
      toast.error('Please upload an image of the certificate.');
      return;
    }

    setCertSaving(true);
    try {
      const formData = new FormData();
      formData.append('title', certForm.title.trim());
      formData.append('issuedBy', certForm.issuedBy.trim());
      formData.append('category', certForm.category.trim() || 'Credential');
      formData.append('year', certForm.year.trim());
      formData.append('credentialUrl', certForm.credentialUrl.trim());
      formData.append('order', certForm.order || 0);

      if (pendingCertFile) {
        formData.append('image', pendingCertFile);
      } else if (certForm.imageUrl) {
        formData.append('imageUrl', certForm.imageUrl);
      }

      if (editingCert) {
        const res = await api.put(`/certificates/${editingCert._id}`, formData);
        if (res.data.success) {
          toast.success(`Certificate "${certForm.title}" updated successfully!`);
          setIsCertModalOpen(false);
          await reloadCertificates();
        }
      } else {
        const res = await api.post('/certificates', formData);
        if (res.data.success) {
          toast.success(`Certificate "${certForm.title}" published to portfolio!`);
          setIsCertModalOpen(false);
          await reloadCertificates();
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save certificate.');
    } finally {
      setCertSaving(false);
    }
  };

  const executeDeleteCert = async (id, title) => {
    try {
      const res = await api.delete(`/certificates/${id}`);
      if (res.data.success) {
        setCertificates((prev) => prev.filter((c) => c._id !== id));
        toast.success(`Certificate "${title}" removed.`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete certificate.');
    }
  };

  // =========================================================================
  // Dedicated Drag & Drop Auto-Scroll Engine (Categories, Skills, Certs, Titles)
  // =========================================================================
  const autoScrollSpeedRef = useRef(0);
  const autoScrollRafRef = useRef(null);
  const isDraggingRef = useRef(false);

  const startAutoScrollLoop = () => {
    if (autoScrollRafRef.current) return;

    const step = () => {
      if (autoScrollSpeedRef.current !== 0) {
        window.scrollBy({ top: autoScrollSpeedRef.current, behavior: 'instant' });
        autoScrollRafRef.current = requestAnimationFrame(step);
      } else {
        autoScrollRafRef.current = null;
      }
    };

    autoScrollRafRef.current = requestAnimationFrame(step);
  };

  const stopAutoScroll = () => {
    autoScrollSpeedRef.current = 0;
    if (autoScrollRafRef.current) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  };

  const handleGlobalDragOver = (e) => {
    if (!isDraggingRef.current) {
      stopAutoScroll();
      return;
    }

    const clientY = e.clientY;
    if (typeof clientY !== 'number') return;

    const EDGE_ZONE = 140; // Proximity threshold from viewport edges in px
    const MAX_SPEED = 24;  // Peak scrolling velocity in px per animation frame
    const viewportHeight = window.innerHeight;

    if (clientY < EDGE_ZONE && clientY >= -60) {
      // Near top of screen: accelerate upwards
      const clampedY = Math.max(0, clientY);
      const ratio = (EDGE_ZONE - clampedY) / EDGE_ZONE;
      autoScrollSpeedRef.current = -Math.max(5, Math.round(ratio * MAX_SPEED));
      startAutoScrollLoop();
    } else if (clientY > viewportHeight - EDGE_ZONE && clientY <= viewportHeight + 60) {
      // Near bottom of screen: accelerate downwards
      const clampedY = Math.min(viewportHeight, clientY);
      const ratio = (clampedY - (viewportHeight - EDGE_ZONE)) / EDGE_ZONE;
      autoScrollSpeedRef.current = Math.max(5, Math.round(ratio * MAX_SPEED));
      startAutoScrollLoop();
    } else {
      autoScrollSpeedRef.current = 0;
    }
  };

  // Mount global drag event listeners for auto-scroll
  useEffect(() => {
    const onWindowDragOver = (e) => {
      handleGlobalDragOver(e);
    };

    const onWindowDragEnd = () => {
      isDraggingRef.current = false;
      stopAutoScroll();
    };

    const onWindowDrop = () => {
      isDraggingRef.current = false;
      stopAutoScroll();
    };

    window.addEventListener('dragover', onWindowDragOver, { passive: false });
    window.addEventListener('dragend', onWindowDragEnd);
    window.addEventListener('drop', onWindowDrop);

    return () => {
      stopAutoScroll();
      window.removeEventListener('dragover', onWindowDragOver);
      window.removeEventListener('dragend', onWindowDragEnd);
      window.removeEventListener('drop', onWindowDrop);
    };
  }, []);

  const handleCertDragStart = (e, index) => {
    isDraggingRef.current = true;
    setDraggedCertIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {
      // IE fallback
    }
  };

  const handleCertDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCertIndex !== index) {
      setDragOverCertIndex(index);
    }
  };

  const handleCertDragLeave = (e, index) => {
    if (dragOverCertIndex === index) {
      setDragOverCertIndex(null);
    }
  };

  const handleCertDrop = async (e, targetIndex) => {
    e.preventDefault();
    isDraggingRef.current = false;
    stopAutoScroll();
    const sourceIndex = draggedCertIndex;
    setDraggedCertIndex(null);
    setDragOverCertIndex(null);

    if (sourceIndex === null || sourceIndex === targetIndex) return;

    const reordered = [...certificates];
    const [moved] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    // Optimistically update frontend state
    setCertificates(reordered);
    toast.success(`Moved "${moved.title}" to position #${targetIndex + 1}`);

    // Persist new order to backend
    try {
      const orderedIds = reordered.map((c) => c._id);
      await api.put('/certificates/reorder', { orderedIds });
    } catch (err) {
      console.error('Failed to save certificate reordering:', err);
      toast.error('Failed to persist certificate order to server.');
      await reloadCertificates();
    }
  };

  const handleCertDragEnd = () => {
    isDraggingRef.current = false;
    stopAutoScroll();
    setDraggedCertIndex(null);
    setDragOverCertIndex(null);
  };

  const uniqueCategories = useMemo(() => {
    const catMap = {};
    skills.forEach((s) => {
      const cat = s.category || 'Core Technologies';
      if (catMap[cat] === undefined) {
        catMap[cat] = s.categoryOrder || 0;
      }
    });

    const raw = Object.keys(catMap);
    return raw.sort((a, b) => {
      const orderA = catMap[a] || 0;
      const orderB = catMap[b] || 0;
      if (orderA && orderB && orderA !== orderB) {
        return orderA - orderB;
      }
      const idxA = TECH_CATEGORIES.indexOf(a);
      const idxB = TECH_CATEGORIES.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [skills]);

  const groupedAdminSkills = useMemo(() => {
    const groups = {};
    skills.forEach((skill) => {
      const cat = skill.category || 'Core Technologies';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(skill);
    });
    // Ensure skills in each category are sorted by display order
    Object.keys(groups).forEach((cat) => {
      groups[cat].sort((a, b) => (a.order || 0) - (b.order || 0));
    });
    // Return sorted object keys matching category order
    const sortedGroups = {};
    uniqueCategories.forEach((cat) => {
      if (groups[cat]) sortedGroups[cat] = groups[cat];
    });
    return sortedGroups;
  }, [skills, uniqueCategories]);

  // Compute number of skills currently featured in About Section (max 4)
  const currentAboutCount = useMemo(() => {
    return skills.filter((s) => s.showInAbout).length;
  }, [skills]);

  // Section (Category) Level Drag & Drop Handlers
  const handleCategoryDragStart = (e, index, category) => {
    isDraggingRef.current = true;
    setDraggedCategoryIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', category);
    } catch {
      // IE fallback
    }
  };

  const handleCategoryDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCategoryIndex !== index) {
      setDragOverCategoryIndex(index);
    }
  };

  const handleCategoryDragLeave = (e, index) => {
    if (dragOverCategoryIndex === index) {
      setDragOverCategoryIndex(null);
    }
  };

  const handleCategoryDrop = async (e, targetIndex) => {
    e.preventDefault();
    isDraggingRef.current = false;
    stopAutoScroll();
    const sourceIndex = draggedCategoryIndex;
    setDraggedCategoryIndex(null);
    setDragOverCategoryIndex(null);

    if (sourceIndex === null || sourceIndex === targetIndex) return;

    const reorderedCategories = [...uniqueCategories];
    const [movedCat] = reorderedCategories.splice(sourceIndex, 1);
    reorderedCategories.splice(targetIndex, 0, movedCat);

    // Optimistically update categoryOrder in local skills state
    const catOrderMap = {};
    reorderedCategories.forEach((cat, idx) => {
      catOrderMap[cat] = idx + 1;
    });

    setSkills((prev) =>
      prev.map((s) => ({
        ...s,
        categoryOrder: catOrderMap[s.category] || s.categoryOrder,
      }))
    );

    toast.success(`Moved section "${movedCat}" to position #${targetIndex + 1}`);

    try {
      await api.put('/skills/reorder-categories', {
        orderedCategories: reorderedCategories,
      });
    } catch (err) {
      console.error('Failed to save category order:', err);
      toast.error('Failed to persist category order to server.');
      await reloadSkills();
    }
  };

  const handleCategoryDragEnd = () => {
    isDraggingRef.current = false;
    stopAutoScroll();
    setDraggedCategoryIndex(null);
    setDragOverCategoryIndex(null);
  };

  // Skill Level Drag & Drop Handlers (within a section)
  const handleSkillDragStart = (e, skill, category) => {
    isDraggingRef.current = true;
    setDraggedSkillId(skill._id);
    setDraggedSkillCategory(category);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', skill._id);
    } catch {
      // fallback
    }
  };

  const handleSkillDragOver = (e, targetSkill, category) => {
    e.preventDefault();
    if (draggedSkillCategory !== category) return;
    e.dataTransfer.dropEffect = 'move';
    if (dragOverSkillId !== targetSkill._id) {
      setDragOverSkillId(targetSkill._id);
    }
  };

  const handleSkillDragLeave = (e, targetSkill) => {
    if (dragOverSkillId === targetSkill._id) {
      setDragOverSkillId(null);
    }
  };

  const handleSkillDrop = async (e, targetSkill, category) => {
    e.preventDefault();
    isDraggingRef.current = false;
    stopAutoScroll();
    const sourceSkillId = draggedSkillId;
    const currentCategory = draggedSkillCategory;
    setDraggedSkillId(null);
    setDragOverSkillId(null);
    setDraggedSkillCategory(null);

    if (!sourceSkillId || sourceSkillId === targetSkill._id || currentCategory !== category) {
      return;
    }

    const catSkills = (groupedAdminSkills[category] || []).slice();
    const sourceIndex = catSkills.findIndex((s) => s._id === sourceSkillId);
    const targetIndex = catSkills.findIndex((s) => s._id === targetSkill._id);

    if (sourceIndex === -1 || targetIndex === -1) return;

    const [movedSkill] = catSkills.splice(sourceIndex, 1);
    catSkills.splice(targetIndex, 0, movedSkill);

    // Build map of new orders
    const orderMap = {};
    catSkills.forEach((s, idx) => {
      orderMap[s._id] = idx + 1;
    });

    // Optimistically update frontend state
    setSkills((prev) =>
      prev.map((s) =>
        orderMap[s._id] !== undefined ? { ...s, order: orderMap[s._id] } : s
      )
    );

    toast.success(`Moved "${movedSkill.name}" to position #${targetIndex + 1} in ${category}`);

    try {
      await api.put('/skills/reorder-skills', {
        orderedIds: catSkills.map((s) => s._id),
      });
    } catch (err) {
      console.error('Failed to save skill reordering:', err);
      toast.error('Failed to persist skill order to server.');
      await reloadSkills();
    }
  };

  const handleSkillDragEnd = () => {
    isDraggingRef.current = false;
    stopAutoScroll();
    setDraggedSkillId(null);
    setDragOverSkillId(null);
    setDraggedSkillCategory(null);
  };


  // Project Management Suite Handlers
  const reloadProjects = async () => {
    try {
      setDataLoading(true);
      const res = await api.get('/projects');
      if (res.data.success) {
        setProjects(res.data.data);
      }
    } catch (err) {
      console.error('Failed to reload projects:', err);
    } finally {
      setDataLoading(false);
    }
  };

  const handleOpenAddProject = () => {
    setEditingProject(null);
    setProjectForm({
      title: '',
      category: '',
      slug: '',
      shortDescription: '',
      longDescription: '',
      technologies: '',
      liveUrl: '',
      appUrl: '',
      githubUrl: '',
      order: projects.length + 1,
      points: [],
    });
    setNewPointInput('');
    setProjectImages([]);
    setIsModalOpen(true);
  };

  const handleOpenEditProject = (proj) => {
    setEditingProject(proj);
    setProjectForm({
      title: proj.title || '',
      category: proj.category || '',
      slug: proj.slug || '',
      shortDescription: proj.shortDescription || proj.description || '',
      longDescription: proj.longDescription || proj.description || proj.shortDescription || '',
      technologies: Array.isArray(proj.technologies)
        ? proj.technologies.join(', ')
        : (proj.technologies || ''),
      liveUrl: proj.liveUrl || '',
      appUrl: proj.appUrl || '',
      githubUrl: proj.githubUrl || '',
      order: proj.order || 0,
      points: Array.isArray(proj.points) ? [...proj.points] : [],
    });
    setNewPointInput('');

    // Pre-populate existing images
    let existingImgs = [];
    if (Array.isArray(proj.images) && proj.images.length > 0) {
      existingImgs = proj.images.map((img, idx) => ({
        id: img._id || img.cloudinaryId || `img-${idx}`,
        url: img.url,
        cloudinaryId: img.cloudinaryId || '',
        caption: img.caption || '',
        order: img.order || idx + 1,
        isLocal: false,
      }));
    } else if (proj.imageUrl) {
      existingImgs = [
        {
          id: 'legacy-cover',
          url: proj.imageUrl,
          cloudinaryId: proj.cloudinaryId || '',
          caption: proj.title,
          order: 1,
          isLocal: false,
        },
      ];
    }
    setProjectImages(existingImgs);
    setIsModalOpen(true);
  };

  // Projects Sequence Drag & Drop
  const handleProjectDragStart = (e, index) => {
    isDraggingRef.current = true;
    setDraggedProjectIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {
      // IE fallback
    }
  };

  const handleProjectDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverProjectIndex !== index) {
      setDragOverProjectIndex(index);
    }
  };

  const handleProjectDragLeave = (e, index) => {
    if (dragOverProjectIndex === index) {
      setDragOverProjectIndex(null);
    }
  };

  const handleProjectDrop = async (e, targetIndex) => {
    e.preventDefault();
    isDraggingRef.current = false;
    stopAutoScroll();
    const sourceIndex = draggedProjectIndex;
    setDraggedProjectIndex(null);
    setDragOverProjectIndex(null);

    if (sourceIndex === null || sourceIndex === targetIndex) return;

    const reordered = [...projects];
    const [moved] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    setProjects(reordered);
    toast.success(`Moved "${moved.title}" to position #${targetIndex + 1}`);

    try {
      const orderedIds = reordered.map((p) => p._id);
      await api.put('/projects/reorder', { orderedIds });
    } catch (err) {
      console.error('Failed to save project reordering:', err);
      toast.error('Failed to save project sequence to server.');
      await reloadProjects();
    }
  };

  const handleProjectDragEnd = () => {
    isDraggingRef.current = false;
    stopAutoScroll();
    setDraggedProjectIndex(null);
    setDragOverProjectIndex(null);
  };

  // Modal Image Gallery Drag & Drop Reordering
  const handleImageDragStart = (e, index) => {
    e.stopPropagation();
    setDraggedImageIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {
      // IE fallback
    }
  };

  const handleImageDragOver = (e, index) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverImageIndex !== index) {
      setDragOverImageIndex(index);
    }
  };

  const handleImageDragLeave = (e, index) => {
    e.stopPropagation();
    if (dragOverImageIndex === index) {
      setDragOverImageIndex(null);
    }
  };

  const handleImageDrop = (e, targetIndex) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceIndex = draggedImageIndex;
    setDraggedImageIndex(null);
    setDragOverImageIndex(null);

    if (sourceIndex === null || sourceIndex === targetIndex) return;

    const reordered = [...projectImages];
    const [moved] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    setProjectImages(reordered);
    toast.info(
      `Photo moved to Slot #${targetIndex + 1}${
        targetIndex === 0 ? ' (★ Main Portfolio Cover)' : ''
      }`
    );
  };

  const handleImageDragEnd = (e) => {
    if (e) e.stopPropagation();
    setDraggedImageIndex(null);
    setDragOverImageIndex(null);
  };

  // Multiple File Selection & Dropzone
  const MAX_PROJECT_IMAGES = 30;

  const handleProjectFilesSelected = (files) => {
    if (!files || files.length === 0) return;
    if (projectImages.length >= MAX_PROJECT_IMAGES) {
      toast.error(`A project can have a maximum of ${MAX_PROJECT_IMAGES} photos and screenshots.`);
      return;
    }

    const availableSlots = MAX_PROJECT_IMAGES - projectImages.length;
    const fileArray = Array.from(files);

    if (fileArray.length > availableSlots) {
      toast.warning(`Only ${availableSlots} more photo(s) could be added to stay within the ${MAX_PROJECT_IMAGES} limit.`);
    }

    const filesToProcess = fileArray.slice(0, availableSlots);
    const validFiles = [];
    const supportedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    for (const file of filesToProcess) {
      if (!supportedImageTypes.includes(file.type)) {
        toast.error(`"${file.name}" is not supported. Please use PNG, JPG, WEBP, or GIF.`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`"${file.name}" exceeds 10MB limit.`);
        continue;
      }
      validFiles.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url: URL.createObjectURL(file),
        file,
        caption: file.name.replace(/\.[^/.]+$/, ''),
        order: projectImages.length + validFiles.length + 1,
        isLocal: true,
      });
    }

    if (validFiles.length > 0) {
      setProjectImages((prev) => [...prev, ...validFiles]);
      toast.info(
        `Added ${validFiles.length} photo(s). Drag them below to arrange display sequence.`
      );
    }
  };

  const handleRemoveProjectImage = (indexToRemove) => {
    setProjectImages((prev) => {
      const target = prev[indexToRemove];
      if (target && target.isLocal && target.url) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((_, idx) => idx !== indexToRemove);
    });
  };

  // Points / Key Highlights Manager
  const handleAddProjectPoint = (e) => {
    if (e) e.preventDefault();
    const trimmed = newPointInput.trim();
    if (!trimmed) return;
    setProjectForm((prev) => ({
      ...prev,
      points: [...prev.points, trimmed],
    }));
    setNewPointInput('');
  };

  const handleRemoveProjectPoint = (indexToRemove) => {
    setProjectForm((prev) => ({
      ...prev,
      points: prev.points.filter((_, idx) => idx !== indexToRemove),
    }));
  };

  // Save / Update Project
  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!projectForm.title.trim()) {
      toast.error('Project title is required.');
      return;
    }
    if (!projectForm.category.trim()) {
      toast.error('Project category is required.');
      return;
    }

    setProjectSaving(true);
    setProjectUploadProgress('');
    const stagedCloudinaryIds = [];
    let projectSaved = false;
    try {
      const payload = {
        title: projectForm.title.trim(),
        category: projectForm.category.trim(),
      };

      const generatedSlug = (projectForm.slug || projectForm.title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      payload.slug = generatedSlug;

      const resolvedShort = projectForm.shortDescription.trim();
      const resolvedLong = projectForm.longDescription.trim() || resolvedShort;

      payload.shortDescription = resolvedShort;
      payload.longDescription = resolvedLong;
      payload.description = resolvedShort || resolvedLong;
      payload.liveUrl = (projectForm.liveUrl || '').trim();
      payload.appUrl = (projectForm.appUrl || '').trim();
      payload.githubUrl = (projectForm.githubUrl || '').trim();
      payload.order = projectForm.order || 0;

      // Technologies
      const techArr = (projectForm.technologies || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      payload.technologies = techArr;

      // Key Points
      payload.points = projectForm.points || [];

      // Upload only one image per request. The deployment rejects oversized
      // multipart requests before the API can run its own image optimizer.
      const images = [];
      const imageCount = projectImages.filter((img) => img.isLocal).length;
      let uploadedCount = 0;
      for (const img of projectImages) {
        if (!img.isLocal) {
          images.push({
            url: img.url,
            cloudinaryId: img.cloudinaryId || '',
            caption: img.caption || '',
            order: images.length + 1,
          });
          continue;
        }

        uploadedCount += 1;
        setProjectUploadProgress(`Uploading image ${uploadedCount} of ${imageCount}...`);
        const preparedFile = await prepareProjectImage(img.file);
        const imageData = new FormData();
        imageData.append('image', preparedFile);
        const uploadResponse = await api.post('/projects/images', imageData, { timeout: 180000 });
        if (!uploadResponse.data.success || !uploadResponse.data.data?.cloudinaryId) {
          throw new Error(`Could not upload "${img.file.name}".`);
        }
        const uploadedImage = uploadResponse.data.data;
        stagedCloudinaryIds.push(uploadedImage.cloudinaryId);
        images.push({
          url: uploadedImage.url,
          cloudinaryId: uploadedImage.cloudinaryId,
          caption: img.caption || uploadedImage.caption || '',
          order: images.length + 1,
        });
      }
      payload.existingImages = images;

      let res;
      setProjectUploadProgress('Saving project...');
      if (editingProject) {
        res = await api.put(`/projects/${editingProject._id}`, payload, { timeout: 180000 });
      } else {
        res = await api.post('/projects', payload, { timeout: 180000 });
      }

      if (!res.data.success) {
        throw new Error(res.data.message || 'Failed to save project.');
      }

      if (res.data.success) {
        projectSaved = true;
        toast.success(
          editingProject
            ? `Project "${projectForm.title}" updated successfully!`
            : `Project "${projectForm.title}" published successfully!`
        );
        setIsModalOpen(false);
        projectImages.forEach((img) => {
          if (img.isLocal && img.url) URL.revokeObjectURL(img.url);
        });
        setProjectImages([]);
        await reloadProjects();
      }
    } catch (err) {
      if (!projectSaved && stagedCloudinaryIds.length > 0) {
        try {
          await api.delete('/projects/images', { data: { cloudinaryIds: stagedCloudinaryIds } });
        } catch (cleanupError) {
          console.warn('Could not clean up staged project images:', cleanupError);
        }
      }
      toast.error(
        err.code === 'ECONNABORTED'
          ? 'Image upload timed out. Please try fewer images or smaller files.'
          : (err.response?.data?.message || err.message || 'Failed to save project.')
      );
    } finally {
      setProjectSaving(false);
      setProjectUploadProgress('');
    }
  };

  // Handle Project Deletion
  const executeDeleteProject = async (id, title) => {
    try {
      const response = await api.delete(`/projects/${id}`);
      if (response.data.success) {
        setProjects((prev) => prev.filter((p) => p._id !== id));
        toast.success(`Project "${title || 'Item'}" removed successfully.`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete project');
    }
  };

  // Title Manager Handlers
  const handleAddTitle = (e) => {
    if (e) e.preventDefault();
    const trimmed = newTitleInput.trim();
    if (!trimmed) return;
    if (
      heroForm.titles.some(
        (t) => t.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      toast.info('Title already exists in rotation.');
      return;
    }
    const updatedTitles = [...heroForm.titles, trimmed];
    setHeroForm((prev) => ({
      ...prev,
      titles: updatedTitles,
      title: updatedTitles[0],
    }));
    setNewTitleInput('');
    toast.success(`Added "${trimmed}" to hero title rotation.`);
  };

  const executeRemoveTitle = (indexToRemove) => {
    if (heroForm.titles.length <= 1) {
      toast.info('You must keep at least one title.');
      return;
    }
    const removedTitle = heroForm.titles[indexToRemove];
    const updatedTitles = heroForm.titles.filter((_, idx) => idx !== indexToRemove);
    setHeroForm((prev) => ({
      ...prev,
      titles: updatedTitles,
      title: updatedTitles[0],
    }));
    toast.info(`Removed "${removedTitle}". Click "Save Hero Details ↗" to publish.`);
  };

  // Reorder titles sequence (first title is always primary)
  const handleReorderTitles = (fromIndex, toIndex) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
    const updated = [...heroForm.titles];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    setHeroForm((prev) => ({
      ...prev,
      titles: updated,
      title: updated[0],
    }));
    toast.info(
      toIndex === 0
        ? `"${moved}" is now the Primary Title (★ Position 1)`
        : `Moved "${moved}" to Position #${toIndex + 1}`
    );
  };

  const handleDragStart = (e, index) => {
    isDraggingRef.current = true;
    setDraggedTitleIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {
      // IE/legacy fallback
    }
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverTitleIndex !== index) {
      setDragOverTitleIndex(index);
    }
  };

  const handleDragLeave = (e, index) => {
    if (dragOverTitleIndex === index) {
      setDragOverTitleIndex(null);
    }
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    isDraggingRef.current = false;
    stopAutoScroll();
    const sourceIndex = draggedTitleIndex;
    setDraggedTitleIndex(null);
    setDragOverTitleIndex(null);
    if (sourceIndex !== null && sourceIndex !== targetIndex) {
      handleReorderTitles(sourceIndex, targetIndex);
    }
  };

  const handleDragEnd = () => {
    isDraggingRef.current = false;
    stopAutoScroll();
    setDraggedTitleIndex(null);
    setDragOverTitleIndex(null);
  };

  const handleMoveTitleUp = (index) => {
    if (index > 0) {
      handleReorderTitles(index, index - 1);
    }
  };

  const handleMoveTitleDown = (index) => {
    if (index < heroForm.titles.length - 1) {
      handleReorderTitles(index, index + 1);
    }
  };

  const handleSaveHero = async (e) => {
    e.preventDefault();
    setHeroSaving(true);
    try {
      const response = await api.put('/hero', heroForm);
      if (response.data.success) {
        await reloadProfile();
        toast.success('Hero & About configuration saved successfully! Changes are live on your portfolio.');
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to update Hero & About details. Please verify inputs.'
      );
    } finally {
      setHeroSaving(false);
    }
  };

  // 1. Password Security Gate View (If not authenticated)
  if (!isAuthenticated) {
    return (
      <div className={styles.adminWrapper}>
        <div className={styles.gateContainer}>
          <div className={styles.gateEmblem}>✦</div>
          <h1 className={styles.gateTitle}>Master Access Gate</h1>
          <p className={styles.gateSubtitle}>
            Restricted administrative terminal. Please enter the master security key configured in server environment.
          </p>

          <form onSubmit={handlePasswordSubmit} className={styles.gateForm}>
            <div className={styles.inputGroup}>
              <label htmlFor="admin-pass" className={styles.inputLabel}>
                Master Password
              </label>
              <div className={styles.inputFieldWrapper}>
                <input
                  id="admin-pass"
                  type={showPassword ? 'text' : 'password'}
                  className={styles.passwordInput}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                  required
                />
                <button
                  type="button"
                  className={styles.toggleVisibilityBtn}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={styles.submitBtn}
              disabled={authLoading}
            >
              {authLoading ? 'Verifying Key...' : 'Authenticate ↗'}
            </button>
          </form>

          <p className={styles.gateFooterNote}>
            Secured via Bcrypt comparison & 24-Hour JWT Authorization Token.
          </p>
          <div className={styles.gateBackWrapper}>
            <a href="/" className={styles.gateBackLink}>← Return to Portfolio</a>
          </div>
        </div>
      </div>
    );
  }

  // 2. Authenticated Admin Portal Dashboard
  return (
    <div className={styles.adminDashboardLayout}>
      {/* Sleek Royal Editorial Sidebar */}
      <aside className={styles.sidebar}>
        {/* Top: Identity Branding */}
        <div className={styles.sidebarHeader}>
          <div className={styles.sidebarBrand}>
            <span className={styles.sidebarEmblem}>✦</span>
            <div className={styles.sidebarBrandInfo}>
              <h2 className={styles.sidebarName}>AKSHAT SHUKLA</h2>
              <span className={styles.sidebarRole}>PORTFOLIO CONSOLE</span>
            </div>
          </div>
          <div className={styles.sidebarStatusLine}>
            <span className={styles.statusDot}></span>
            <span className={styles.statusText}>SYS // ONLINE</span>
          </div>
        </div>

        {/* Middle: Navigation Items */}
        <nav className={styles.sidebarNav} aria-label="Admin Navigation Tabs">
          <span className={styles.navSectionLabel}>MODULES</span>
          <button
            type="button"
            onClick={() => setActiveTab('hero')}
            className={`${styles.navItem} ${activeTab === 'hero' ? styles.navItemActive : ''}`}
          >
            <span className={styles.navIndex}>01</span>
            <LayoutDashboard size={15} className={styles.navIcon} />
            <span className={styles.navLabel}>Hero & About</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('skills')}
            className={`${styles.navItem} ${activeTab === 'skills' ? styles.navItemActive : ''}`}
          >
            <span className={styles.navIndex}>02</span>
            <Layers size={15} className={styles.navIcon} />
            <span className={styles.navLabel}>Tech Stack</span>
            <span className={styles.navBadge}>{skills.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('projects')}
            className={`${styles.navItem} ${activeTab === 'projects' ? styles.navItemActive : ''}`}
          >
            <span className={styles.navIndex}>03</span>
            <FolderGit2 size={15} className={styles.navIcon} />
            <span className={styles.navLabel}>Curated Works</span>
            <span className={styles.navBadge}>{projects.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('certificates')}
            className={`${styles.navItem} ${activeTab === 'certificates' ? styles.navItemActive : ''}`}
          >
            <span className={styles.navIndex}>04</span>
            <Award size={15} className={styles.navIcon} />
            <span className={styles.navLabel}>Certifications</span>
            <span className={styles.navBadge}>{certificates.length}</span>
          </button>

          <button type="button" onClick={() => setActiveTab('education')} className={`${styles.navItem} ${activeTab === 'education' ? styles.navItemActive : ''}`}>
            <span className={styles.navIndex}>05</span><GraduationCap size={15} className={styles.navIcon} /><span className={styles.navLabel}>Education</span>
          </button>
          <button type="button" onClick={() => setActiveTab('experience')} className={`${styles.navItem} ${activeTab === 'experience' ? styles.navItemActive : ''}`}>
            <span className={styles.navIndex}>06</span><BriefcaseBusiness size={15} className={styles.navIcon} /><span className={styles.navLabel}>Experience</span>
          </button>
          <button type="button" onClick={() => setActiveTab('contactSettings')} className={`${styles.navItem} ${activeTab === 'contactSettings' ? styles.navItemActive : ''}`}>
            <span className={styles.navIndex}>07</span>
            <Mail size={15} className={styles.navIcon} /><span className={styles.navLabel}>Contact & Socials</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`${styles.navItem} ${activeTab === 'messages' ? styles.navItemActive : ''}`}
          >
            <span className={styles.navIndex}>08</span>
            <Mail size={15} className={styles.navIcon} />
            <span className={styles.navLabel}>Inquiries</span>
            {messages.length > 0 ? (
              <span className={`${styles.navBadge} ${styles.navBadgeAlert}`}>{messages.length}</span>
            ) : (
              <span className={styles.navBadge}>0</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`${styles.navItem} ${activeTab === 'security' ? styles.navItemActive : ''}`}
          >
            <span className={styles.navIndex}>09</span>
            <ShieldCheck size={15} className={styles.navIcon} />
            <span className={styles.navLabel}>Security & Config</span>
          </button>
        </nav>

        {/* Bottom: Sidebar Actions & Logout */}
        <div className={styles.sidebarFooter}>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.sidebarSiteLink}
            title="Open live portfolio in a new tab"
          >
            <ExternalLink size={13} />
            <span>View Live Site ↗</span>
          </a>

          <button
            type="button"
            onClick={handleLogout}
            className={styles.sidebarLogoutBtn}
            title="End admin session"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={styles.mainContent}>
        {/* Editorial Top Bar */}
        <header className={styles.mainTopBar}>
          <div className={styles.topBreadcrumb}>
            <span className={styles.breadRoot}>CONSOLE</span>
            <span className={styles.breadDivider}>/</span>
            <span className={styles.breadCurrent}>
              {activeTab === 'hero' && 'HERO & ABOUT'}
              {activeTab === 'contactSettings' && 'CONTACT & SOCIALS'}
              {activeTab === 'education' && 'EDUCATION ARCHIVE'}
              {activeTab === 'experience' && 'PROFESSIONAL JOURNEY'}
              {activeTab === 'skills' && 'TECH STACK ARSENAL'}
              {activeTab === 'projects' && 'CURATED WORKS'}
              {activeTab === 'messages' && 'INQUIRIES'}
              {activeTab === 'security' && 'SECURITY & CONFIG'}
            </span>
          </div>
          <div className={styles.topBarMeta}>
            <span className={styles.topBarSecure}>MASTER KEY AUTHENTICATED</span>
          </div>
        </header>

        {/* Tab 0: Hero & About Section Management */}
      {activeTab === 'contactSettings' && <ContactSettings />}
      {activeTab === 'education' && <EducationManagement />}
      {activeTab === 'experience' && <ExperienceManagement />}
      {activeTab === 'hero' && (
        <section className={styles.tabPanel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>Hero & About Configuration</h2>
              <p className={styles.fieldHelp}>
                Configure developer identity, headlines, metrics, and the About Me introduction.
              </p>
            </div>
          </div>

          <div className={styles.editorCard}>
            <form onSubmit={handleSaveHero} className={styles.editorForm}>
              {/* Row 1: First Name & Last Name (Stored Separately) */}
              <div className={styles.formTwoCol}>
                <div className={styles.inputGroup}>
                  <label htmlFor="hero-firstname" className={styles.inputLabel}>
                    First Name
                  </label>
                  <input
                    id="hero-firstname"
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. AKSHAT"
                    value={heroForm.firstName}
                    onChange={(e) =>
                      setHeroForm((prev) => ({
                        ...prev,
                        firstName: e.target.value,
                        name: `${e.target.value} ${prev.lastName}`.trim(),
                      }))
                    }
                    required
                  />
                  <span className={styles.fieldHelp}>Hero line 1 display & greeting emphasis</span>
                </div>

                <div className={styles.inputGroup}>
                  <label htmlFor="hero-lastname" className={styles.inputLabel}>
                    Last Name
                  </label>
                  <input
                    id="hero-lastname"
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. SHUKLA"
                    value={heroForm.lastName}
                    onChange={(e) =>
                      setHeroForm((prev) => ({
                        ...prev,
                        lastName: e.target.value,
                        name: `${prev.firstName} ${e.target.value}`.trim(),
                      }))
                    }
                  />
                  <span className={styles.fieldHelp}>Hero line 2 display with crimson period accent</span>
                </div>
              </div>

              {/* Row 2: Rotating Professional Titles */}
              <div className={styles.inputGroup}>
                <label className={styles.inputLabel}>
                  Professional Titles (Rotating in Hero)
                </label>
                  <div className={styles.titleInputRow}>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. MERN Developer, Fullstack Developer..."
                      value={newTitleInput}
                      onChange={(e) => setNewTitleInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTitle(e);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className={styles.addTitleBtn}
                      onClick={handleAddTitle}
                    >
                      + Add
                    </button>
                  </div>
                  <span className={styles.fieldHelp}>
                    Drag items or use arrows to reorder. The 1st title is always Primary (About, Footer). In Hero, all titles cycle with human typewriter cadence.
                  </span>

                  <div className={styles.titleBadgeList}>
                    {heroForm.titles.map((t, idx) => {
                      const isPrimary = idx === 0;
                      const isDragging = draggedTitleIndex === idx;
                      const isDragOver = dragOverTitleIndex === idx;
                      return (
                        <div
                          key={`${t}-${idx}`}
                          draggable={heroForm.titles.length > 1}
                          onDragStart={(e) => handleDragStart(e, idx)}
                          onDragOver={(e) => handleDragOver(e, idx)}
                          onDragLeave={(e) => handleDragLeave(e, idx)}
                          onDrop={(e) => handleDrop(e, idx)}
                          onDragEnd={handleDragEnd}
                          className={`${styles.titleBadge} ${isPrimary ? styles.primaryTitleBadge : ''} ${
                            isDragging ? styles.titleDragging : ''
                          } ${isDragOver ? styles.titleDragOver : ''}`}
                        >
                          {heroForm.titles.length > 1 && (
                            <span
                              className={styles.dragHandle}
                              title="Drag to reorder sequence"
                              aria-label="Drag to reorder"
                            >
                              <GripVertical size={13} />
                            </span>
                          )}

                          {isPrimary ? (
                            <span className={styles.primaryTag}>★ Primary</span>
                          ) : (
                            <span className={styles.secondaryTag}>#{idx + 1}</span>
                          )}

                          <span className={styles.titleText}>{t}</span>

                          {heroForm.titles.length > 1 && (
                            <div className={styles.titleOrderButtons}>
                              <button
                                type="button"
                                className={styles.moveBtn}
                                onClick={() => handleMoveTitleUp(idx)}
                                disabled={idx === 0}
                                title={idx === 0 ? 'Already primary' : 'Move up (higher priority)'}
                                aria-label={`Move ${t} up`}
                              >
                                <ChevronUp size={11} />
                              </button>
                              <button
                                type="button"
                                className={styles.moveBtn}
                                onClick={() => handleMoveTitleDown(idx)}
                                disabled={idx === heroForm.titles.length - 1}
                                title={
                                  idx === heroForm.titles.length - 1
                                    ? 'Already lowest'
                                    : 'Move down (lower priority)'
                                }
                                aria-label={`Move ${t} down`}
                              >
                                <ChevronDown size={11} />
                              </button>
                            </div>
                          )}

                          {heroForm.titles.length > 1 && (
                            <button
                              type="button"
                              className={styles.removeTitleBtn}
                              onClick={() => {
                                openConfirmDialog({
                                  title: 'Remove Rotating Hero Title?',
                                  itemName: t,
                                  message: `Are you sure you want to remove "${t}" from your hero rotating titles?`,
                                  confirmLabel: 'Remove Title',
                                  onConfirm: () => executeRemoveTitle(idx),
                                });
                              }}
                              title={`Remove ${t}`}
                              aria-label={`Remove ${t}`}
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

              <div className={styles.inputGroup}>
                <label htmlFor="hero-desc" className={styles.inputLabel}>
                  Short Bio / Description
                </label>
                <textarea
                  id="hero-desc"
                  rows={3}
                  className={`${styles.formInput} ${styles.formTextarea}`}
                  placeholder="I design and build scalable web applications with modern technologies, turning ideas into real digital experiences."
                  value={heroForm.shortDesc}
                  onChange={(e) => setHeroForm({ ...heroForm, shortDesc: e.target.value })}
                  required
                />
              </div>

              <div className={styles.formTwoCol}>
                <div className={styles.inputGroup}>
                  <label htmlFor="hero-projects" className={styles.inputLabel}>
                    Projects Completed Stat
                  </label>
                  <input
                    id="hero-projects"
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. 15+"
                    value={heroForm.projectsCompleted}
                    onChange={(e) => setHeroForm({ ...heroForm, projectsCompleted: e.target.value })}
                    required
                  />
                  <span className={styles.fieldHelp}>Number displayed with stylized red accent</span>
                </div>

                <div className={styles.inputGroup}>
                  <label htmlFor="hero-exp" className={styles.inputLabel}>
                    Years Experience Stat
                  </label>
                  <input
                    id="hero-exp"
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. 1.2+"
                    value={heroForm.experienceYears}
                    onChange={(e) => setHeroForm({ ...heroForm, experienceYears: e.target.value })}
                    required
                  />
                  <span className={styles.fieldHelp}>Years of experience metric</span>
                </div>
              </div>

              <div className={styles.formTwoCol}>
                <div className={styles.inputGroup}>
                  <label htmlFor="hero-highlight" className={styles.inputLabel}>
                    Floating Highlight Quote
                  </label>
                  <input
                    id="hero-highlight"
                    type="text"
                    className={styles.formInput}
                    placeholder="Focused on building impactful and user-centric web experiences."
                    value={heroForm.highlightText}
                    onChange={(e) => setHeroForm({ ...heroForm, highlightText: e.target.value })}
                  />
                </div>

                <div className={styles.inputGroup}>
                  <div className={styles.labelWithAction}>
                    <label htmlFor="hero-resume" className={styles.inputLabel}>
                      Résumé Link (Google Drive / Cloud / PDF)
                    </label>
                    {heroForm.resumeUrl && heroForm.resumeUrl.trim() && (
                      <a
                        href={normalizeUrl(heroForm.resumeUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.inlineTestLink}
                        title="Test opening this link in a new tab"
                      >
                        Test Link ↗
                      </a>
                    )}
                  </div>
                  <input
                    id="hero-resume"
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. https://drive.google.com/file/d/.../view?usp=sharing"
                    value={heroForm.resumeUrl}
                    onChange={(e) => setHeroForm({ ...heroForm, resumeUrl: e.target.value })}
                  />
                  <span className={styles.fieldHelp}>
                    Paste your Google Drive link (make sure file sharing is set to "Anyone with the link"). Clicking the button on your portfolio will open it in a new tab.
                  </span>
                </div>
              </div>

              {/* Section Divider: About Me Section Customization */}
              <div className={styles.sectionDivider}>
                <div className={styles.sectionDividerLine}></div>
                <span className={styles.sectionDividerBadge}>✦ ABOUT ME SECTION CUSTOMIZATION</span>
                <div className={styles.sectionDividerLine}></div>
              </div>

              {/* Compact About Section Customization Container */}
              <div className={styles.aboutCompactSection}>
                <div className={styles.inputGroup}>
                  <label htmlFor="about-desc" className={styles.inputLabel}>
                    About Introduction / Bio
                  </label>
                  <textarea
                    id="about-desc"
                    rows={2}
                    className={`${styles.formInput} ${styles.compactTextarea}`}
                    placeholder="I’m a software developer focused on building secure, responsive, and production-ready digital products..."
                    value={heroForm.aboutDesc}
                    onChange={(e) => setHeroForm({ ...heroForm, aboutDesc: e.target.value })}
                  />
                  <span className={styles.aboutCompactDescHelp}>
                    Displayed in the About Me section directly below "HELLO, I’M {heroForm.firstName || 'AKSHAT'}."
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className={styles.submitBtn}
                disabled={heroSaving}
              >
                {heroSaving
                  ? 'Saving Changes...'
                  : 'Save Hero & About Details ↗'}
              </button>
            </form>

            {/* Live Data Preview Summary */}
            <div className={styles.previewContainer}>
              <div className={styles.previewHeading}>✦ Live Configuration Preview</div>
              <div className={styles.previewGrid}>
                <div className={styles.previewItem}>
                  <span className={styles.previewLabel}>First & Last Name</span>
                  <span className={styles.previewValue}>
                    {heroForm.firstName || 'AKSHAT'} {heroForm.lastName || 'SHUKLA'}
                  </span>
                </div>
                <div className={styles.previewItem}>
                  <span className={styles.previewLabel}>Primary Role (Site-wide)</span>
                  <span className={styles.previewValue}>{heroForm.titles[0] || heroForm.title || 'SOFTWARE DEVELOPER'}</span>
                </div>
                <div className={styles.previewItem}>
                  <span className={styles.previewLabel}>Hero Typewriter Rotation ({heroForm.titles.length})</span>
                  <span className={styles.previewValue}>{heroForm.titles.join('  ✦  ')}</span>
                </div>
                <div className={styles.previewItem}>
                  <span className={styles.previewLabel}>Projects Stat</span>
                  <span className={styles.previewValue}>{heroForm.projectsCompleted || '15+'}</span>
                </div>
                <div className={styles.previewItem}>
                  <span className={styles.previewLabel}>Experience Stat</span>
                  <span className={styles.previewValue}>{heroForm.experienceYears || '1.2+'}</span>
                </div>
                <div className={styles.previewItem}>
                  <span className={styles.previewLabel}>About Me Bio Snippet</span>
                  <span className={styles.previewValue}>
                    {heroForm.aboutDesc ? `${heroForm.aboutDesc.slice(0, 75)}...` : 'Default Introduction'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Tab: Tech Stack & Arsenal Management */}
      {activeTab === 'skills' && (
        <section className={styles.tabPanel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>Tech Stack &amp; Arsenal</h2>
              <p className={styles.fieldHelp}>
                Configure technologies, frameworks, and tools organized into dynamic portfolio sections.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenAddSkill}
              className={styles.addPrimaryBtn}
            >
              <Plus size={15} />
              <span>Add New Skill</span>
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className={styles.categoryFilterRow}>
            <button
              type="button"
              className={`${styles.filterPill} ${selectedCategoryFilter === 'ALL' ? styles.filterPillActive : ''}`}
              onClick={() => setSelectedCategoryFilter('ALL')}
            >
              All Sections ({skills.length})
            </button>
            {uniqueCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`${styles.filterPill} ${selectedCategoryFilter === cat ? styles.filterPillActive : ''}`}
                onClick={() => setSelectedCategoryFilter(cat)}
              >
                {cat} ({groupedAdminSkills[cat]?.length || 0})
              </button>
            ))}
          </div>

          {/* Drag & Drop Sequence Notice Pill */}
          <div className={styles.dragNoticePill}>
            <GripVertical size={13} className={styles.dragNoticeIcon} />
            <span>
              <strong>Two-Level Drag &amp; Drop:</strong> Grab any section header handle to reorder categories • Grab and drag any skill card to reorder technologies within that section. Sequence updates instantly on your portfolio.
            </span>
          </div>

          {/* Grouped Skills Display */}
          {skillsLoading ? (
            <div className={styles.skillsLoadingState}>
              <RefreshCw size={24} className={styles.spinningIcon} />
              <span>Loading technical arsenal...</span>
            </div>
          ) : skills.length === 0 ? (
            <div className={styles.emptySkillsState}>
              <p>No skills configured yet.</p>
              <button
                type="button"
                onClick={handleOpenAddSkill}
                className={styles.addPrimaryBtn}
              >
                <Plus size={14} /> Add First Skill
              </button>
            </div>
          ) : (
            <div className={styles.skillsSectionsContainer}>
              {Object.entries(groupedAdminSkills)
                .filter(([cat]) => selectedCategoryFilter === 'ALL' || selectedCategoryFilter === cat)
                .map(([cat, catSkills]) => {
                  const catIndex = uniqueCategories.indexOf(cat);
                  const isCatDragging = draggedCategoryIndex === catIndex;
                  const isCatDragOver = dragOverCategoryIndex === catIndex;
                  const canDragCategory = selectedCategoryFilter === 'ALL' && uniqueCategories.length > 1;

                  return (
                    <div
                      key={cat}
                      draggable={canDragCategory}
                      onDragStart={(e) => handleCategoryDragStart(e, catIndex, cat)}
                      onDragOver={(e) => handleCategoryDragOver(e, catIndex)}
                      onDragLeave={(e) => handleCategoryDragLeave(e, catIndex)}
                      onDrop={(e) => handleCategoryDrop(e, catIndex)}
                      onDragEnd={handleCategoryDragEnd}
                      className={`${styles.adminSkillCategorySection} ${
                        isCatDragging ? styles.adminCategorySectionDragging : ''
                      } ${isCatDragOver ? styles.adminCategorySectionDragOver : ''}`}
                    >
                      <div className={styles.adminCategoryHeader}>
                        <div className={styles.adminCategoryTitleGroup}>
                          {canDragCategory && (
                            <span
                              className={styles.adminCategoryDragGrip}
                              title="Drag to reorder category section sequence"
                              aria-label="Drag to reorder section"
                            >
                              <GripVertical size={16} />
                            </span>
                          )}
                          <span className={styles.adminCategoryIndex}>
                            {String(catIndex + 1).padStart(2, '0')}
                          </span>
                          <span className={styles.adminCategorySlash}>/</span>
                          <h3 className={styles.adminCategoryTitle}>{cat}</h3>
                          <span className={styles.adminCategoryBadge}>{catSkills.length}</span>
                        </div>
                        <button
                          type="button"
                          className={styles.addSkillToCategoryBtn}
                          onClick={() => {
                            setEditingSkill(null);
                            setSkillForm({
                              name: '',
                              category: cat,
                              customCategory: '',
                              order: catSkills.length + 1,
                              iconUrl: '',
                            });
                            setPendingSkillIconFile(null);
                            if (pendingSkillIconPreview) URL.revokeObjectURL(pendingSkillIconPreview);
                            setPendingSkillIconPreview(null);
                            setRemoveSkillIcon(false);
                            setIsCategoryDropdownOpen(false);
                            setIsSkillModalOpen(true);
                          }}
                        >
                          <Plus size={12} />
                          <span>Add to {cat}</span>
                        </button>
                      </div>

                      <div className={styles.adminSkillsGrid}>
                        {catSkills.map((skill, skillIdx) => {
                          const isSkillDragging = draggedSkillId === skill._id;
                          const isSkillDragOver = dragOverSkillId === skill._id;

                          return (
                            <div
                              key={skill._id}
                              draggable={true}
                              onDragStart={(e) => {
                                e.stopPropagation();
                                handleSkillDragStart(e, skill, cat);
                              }}
                              onDragOver={(e) => {
                                e.stopPropagation();
                                handleSkillDragOver(e, skill, cat);
                              }}
                              onDragLeave={(e) => {
                                e.stopPropagation();
                                handleSkillDragLeave(e, skill);
                              }}
                              onDrop={(e) => {
                                e.stopPropagation();
                                handleSkillDrop(e, skill, cat);
                              }}
                              onDragEnd={(e) => {
                                e.stopPropagation();
                                handleSkillDragEnd();
                              }}
                              className={`${styles.adminSkillCard} ${
                                isSkillDragging ? styles.adminSkillCardDragging : ''
                              } ${isSkillDragOver ? styles.adminSkillCardDragOver : ''}`}
                            >
                              <span
                                className={styles.adminSkillDragGrip}
                                title="Drag to reorder skill within this section"
                                aria-label="Drag to reorder skill"
                              >
                                <GripVertical size={13} />
                              </span>
                              <div className={styles.adminSkillIconBox}>
                                {skill.iconUrl ? (
                                  <img
                                    src={skill.iconUrl}
                                    alt={skill.name}
                                    className={styles.adminSkillImg}
                                  />
                                ) : (
                                  <span className={styles.adminSkillEmblem}>◆</span>
                                )}
                              </div>
                              <div className={styles.adminSkillInfo}>
                                <div className={styles.adminSkillNameRow}>
                                  <h4 className={styles.adminSkillName}>{skill.name}</h4>
                                  {skill.showInAbout && (
                                    <span
                                      className={styles.aboutSpecialBadge}
                                      title={`Featured in About Section${skill.aboutSubtitle ? ` (${skill.aboutSubtitle})` : ''}`}
                                    >
                                      ✦ About{skill.aboutSubtitle ? ` · ${skill.aboutSubtitle}` : ''}
                                    </span>
                                  )}
                                </div>
                                <span className={styles.adminSkillOrder}>#{skillIdx + 1}</span>
                              </div>
                              <div className={styles.adminSkillActions}>
                                <button
                                  type="button"
                                  className={styles.skillActionEditBtn}
                                  onClick={() => handleOpenEditSkill(skill)}
                                  title="Edit Skill"
                                >
                                  <Edit3 size={13} />
                                </button>
                                <button
                                  type="button"
                                  className={styles.skillActionDeleteBtn}
                                  onClick={() => {
                                    openConfirmDialog({
                                      title: 'Delete Skill from Tech Stack?',
                                      itemName: skill.name,
                                      message: `Are you sure you want to delete "${skill.name}" from ${skill.category}? This will immediately remove it from your live portfolio.`,
                                      confirmLabel: 'Delete Skill',
                                      onConfirm: () => executeDeleteSkill(skill._id, skill.name),
                                    });
                                  }}
                                  title="Delete Skill"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* Tab 1: Projects Management */}
      {activeTab === 'projects' && (
        <section className={styles.tabPanel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>Curated Projects &amp; Case Studies</h2>
              <p className={styles.fieldHelp}>
                Manage your portfolio works. Top 3 projects display in the large alternating editorial showcase, while subsequent projects automatically populate the horizontal scrollable archive reel.
              </p>
            </div>
            <button
              type="button"
              className={styles.addPrimaryBtn}
              onClick={handleOpenAddProject}
            >
              <Plus size={15} />
              <span>Add New Project</span>
            </button>
          </div>

          {dataLoading ? (
            <div className={styles.skillsLoadingState}>
              <RefreshCw size={24} className={styles.spinningIcon} />
              <span>Loading projects archive...</span>
            </div>
          ) : projects.length === 0 ? (
            <div className={styles.emptyCertState}>
              <FolderGit2 size={42} className={styles.emptyCertIcon} />
              <h3 className={styles.emptyCertTitle}>No projects in database yet</h3>
              <p className={styles.emptyCertHelp}>
                Create your first project case study with descriptions, key highlights, and screenshot gallery.
              </p>
              <button
                type="button"
                onClick={handleOpenAddProject}
                className={styles.addPrimaryBtn}
              >
                <Plus size={14} /> Add First Project
              </button>
            </div>
          ) : (
            <>
              {/* Drag & Drop Sequence Notice Pill */}
              <div className={styles.dragNoticePill}>
                <GripVertical size={13} className={styles.dragNoticeIcon} />
                <span>
                  <strong>Drag &amp; Drop Sequence:</strong> Grab any card below to reorder. Sequence updates instantly on your live portfolio. Positions 01–03 appear in the large editorial alternating hero section; positions 04+ appear in the horizontal scrollable archive.
                </span>
              </div>

              <div className={styles.projectAdminList}>
                {projects.map((proj, index) => {
                  const coverImage = proj.imageUrl || (proj.images && proj.images[0]?.url);
                  const isDragging = draggedProjectIndex === index;
                  const isDragOver = dragOverProjectIndex === index;

                  let positionBadge = '';
                  let badgeVariant = '';
                  if (index === 0) {
                    positionBadge = '★ Top 01 · Editorial (Text Left)';
                    badgeVariant = styles.badgeTopOne;
                  } else if (index === 1) {
                    positionBadge = '★ Top 02 · Editorial (Img Left / Text Right)';
                    badgeVariant = styles.badgeTopTwo;
                  } else if (index === 2) {
                    positionBadge = '★ Top 03 · Editorial (Text Left)';
                    badgeVariant = styles.badgeTopThree;
                  } else {
                    positionBadge = `Archive Reel · Slot ${String(index + 1).padStart(2, '0')}`;
                    badgeVariant = styles.badgeArchive;
                  }

                  return (
                    <article
                      key={proj._id}
                      draggable={true}
                      onDragStart={(e) => handleProjectDragStart(e, index)}
                      onDragOver={(e) => handleProjectDragOver(e, index)}
                      onDragLeave={(e) => handleProjectDragLeave(e, index)}
                      onDrop={(e) => handleProjectDrop(e, index)}
                      onDragEnd={handleProjectDragEnd}
                      className={`${styles.projectAdminCard} ${
                        isDragging ? styles.projectCardDragging : ''
                      } ${isDragOver ? styles.projectCardDragOver : ''}`}
                    >
                      <div className={styles.projectDragHandle} title="Drag to reorder sequence">
                        <GripVertical size={18} />
                      </div>

                      <div className={styles.projectThumbWrap}>
                        {coverImage ? (
                          <img
                            src={coverImage}
                            alt={proj.title}
                            className={styles.projectAdminThumb}
                          />
                        ) : (
                          <div className={styles.projectThumbFallback}>
                            <span>{(proj.title || 'PR').slice(0, 2).toUpperCase()}</span>
                          </div>
                        )}
                        <span className={styles.projectOrderIndex}>
                          {String(index + 1).padStart(2, '0')}
                        </span>
                      </div>

                      <div className={styles.projectAdminDetails}>
                        <div className={styles.projectHeaderRow}>
                          <span className={`${styles.projectPositionBadge} ${badgeVariant}`}>
                            {positionBadge}
                          </span>
                          <span className={styles.projectCategoryBadge}>{proj.category}</span>
                        </div>

                        <h3 className={styles.projectAdminTitle}>{proj.title}</h3>

                        <p className={styles.projectAdminDesc}>
                          {proj.shortDescription || proj.description || 'No short summary provided.'}
                        </p>

                        <div className={styles.projectMetaChips}>
                          {Array.isArray(proj.technologies) && proj.technologies.length > 0 && (
                            <div className={styles.projectTechList}>
                              {proj.technologies.slice(0, 4).map((tech) => (
                                <span key={tech} className={styles.projectTechChip}>
                                  {tech}
                                </span>
                              ))}
                              {proj.technologies.length > 4 && (
                                <span className={styles.projectTechMore}>
                                  +{proj.technologies.length - 4} more
                                </span>
                              )}
                            </div>
                          )}

                          <div className={styles.projectStatsChips}>
                            {Array.isArray(proj.points) && proj.points.length > 0 && (
                              <span className={styles.statChip}>
                                {proj.points.length} Highlights
                              </span>
                            )}
                            {Array.isArray(proj.images) && proj.images.length > 0 && (
                              <span className={styles.statChip}>
                                {proj.images.length} Photos
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className={styles.projectActionsColumn}>
                        <a
                          href={`/project/${proj.slug || proj._id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.projectPreviewBtn}
                          title="Preview case study page in new tab"
                        >
                          <ExternalLink size={13} />
                          <span>View Page</span>
                        </a>

                        <button
                          type="button"
                          className={styles.projectEditBtn}
                          onClick={() => handleOpenEditProject(proj)}
                          title="Edit project details, highlights & photos"
                        >
                          <Edit3 size={13} />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          className={styles.projectDeleteBtn}
                          onClick={() => {
                            openConfirmDialog({
                              title: 'Delete Portfolio Project?',
                              itemName: proj.title,
                              message: `Are you sure you want to delete project "${proj.title}"? This record, its case study narrative, and all its uploaded screenshots will be permanently removed.`,
                              confirmLabel: 'Delete Project',
                              onConfirm: () => executeDeleteProject(proj._id, proj.title),
                            });
                          }}
                          title="Delete project permanently"
                        >
                          <Trash2 size={13} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* Tab: Certifications Management */}
      {activeTab === 'certificates' && (
        <section className={styles.tabPanel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>Certifications &amp; Credentials</h2>
              <p className={styles.fieldHelp}>
                Upload official certificates with title, issuing authority, and verification links to reflect in a grid on your portfolio.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenAddCert}
              className={styles.addPrimaryBtn}
            >
              <Plus size={15} />
              <span>Add New Certificate</span>
            </button>
          </div>

          {certsLoading ? (
            <div className={styles.skillsLoadingState}>
              <RefreshCw size={24} className={styles.spinningIcon} />
              <span>Loading certificates archive...</span>
            </div>
          ) : certificates.length === 0 ? (
            <div className={styles.emptyCertState}>
              <Award size={42} className={styles.emptyCertIcon} />
              <h3 className={styles.emptyCertTitle}>No certificates registered yet</h3>
              <p className={styles.emptyCertHelp}>
                Upload your credentials (Coursera, HackerRank, Udemy, Meta, or universities) to display them in a verified grid on your portfolio.
              </p>
              <button
                type="button"
                onClick={handleOpenAddCert}
                className={styles.addPrimaryBtn}
              >
                <Plus size={14} /> Add First Certificate
              </button>
            </div>
          ) : (
            <>
              <div className={styles.dragNoticePill}>
                <GripVertical size={13} className={styles.dragNoticeIcon} />
                <span>
                  <strong>Drag &amp; Drop Sequence:</strong> Grab and reorder any card below. Display sequence updates automatically on your live portfolio.
                </span>
              </div>

              <div className={styles.certAdminGrid}>
                {certificates.map((cert, index) => (
                  <article
                    key={cert._id}
                    draggable={true}
                    onDragStart={(e) => handleCertDragStart(e, index)}
                    onDragOver={(e) => handleCertDragOver(e, index)}
                    onDragLeave={(e) => handleCertDragLeave(e, index)}
                    onDrop={(e) => handleCertDrop(e, index)}
                    onDragEnd={handleCertDragEnd}
                    className={`${styles.certAdminCard} ${
                      draggedCertIndex === index ? styles.certCardDragging : ''
                    } ${dragOverCertIndex === index ? styles.certCardDragOver : ''}`}
                  >
                    <div className={styles.certAdminThumbnailWrap}>
                      <img
                        src={cert.imageUrl}
                        alt={cert.title}
                        className={styles.certAdminThumbnail}
                      />
                      <span className={styles.certAdminIndexBadge}>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className={styles.certDragGripHandle} title="Drag to reorder sequence">
                        <GripVertical size={14} />
                      </div>
                    </div>
                    <div className={styles.certAdminMeta}>
                      <span className={styles.certAdminCategoryBadge}>
                        {cert.category || 'Credential'}
                      </span>
                      <h3 className={styles.certAdminTitle}>{cert.title}</h3>
                      <p className={styles.certAdminIssuer}>
                        Issued by: <strong>{cert.issuedBy}</strong>
                        {cert.year && <span> · {cert.year}</span>}
                      </p>
                      {cert.credentialUrl && (
                        <a
                          href={normalizeUrl(cert.credentialUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.certAdminVerifyLink}
                        >
                          <span>Verify Credential ↗</span>
                        </a>
                      )}
                    </div>
                    <div className={styles.certAdminActions}>
                      <button
                        type="button"
                        onClick={() => handleOpenEditCert(cert)}
                        className={styles.certEditBtn}
                        title="Edit certificate details or image"
                      >
                        <Edit3 size={13} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          openConfirmDialog({
                            title: 'Delete Certificate Credential?',
                            itemName: cert.title,
                            message: `Are you sure you want to delete certificate "${cert.title}" (Issued by ${cert.issuedBy})? This will permanently remove its record and preview from your portfolio.`,
                            confirmLabel: 'Delete Certificate',
                            onConfirm: () => executeDeleteCert(cert._id, cert.title),
                          });
                        }}
                        className={styles.certDeleteBtn}
                        title="Delete certificate"
                      >
                        <Trash2 size={13} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* Tab 2: Contact Form Inquiries */}
      {activeTab === 'messages' && (
        <section className={styles.tabPanel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Received Inquiries</h2>
          </div>

          {dataLoading ? (
            <p className={styles.emptyState}>Loading messages...</p>
          ) : messages.length === 0 ? (
            <p className={styles.emptyState}>No inquiries received yet.</p>
          ) : (
            <div className={styles.messagesList}>
              {messages.map((msg) => (
                <div key={msg._id} className={styles.messageCard}>
                  <div className={styles.messageHeader}>
                    <div>
                      <h3 className={styles.senderName}>{msg.name}</h3>
                      <span className={styles.senderEmail}>{msg.email}</span>
                    </div>
                    <span className={styles.messageDate}>
                      {new Date(msg.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className={styles.messageBody}>{msg.message}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Security & Server Config */}
      {activeTab === 'security' && (
        <section className={styles.tabPanel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>System Security Overview</h2>
          </div>

          <div className={styles.securityCard}>
            <div className={styles.configRow}>
              <span className={styles.configLabel}>Authentication Mechanism</span>
              <span className={styles.configValue}>Bcrypt Master Password Comparison</span>
            </div>
            <div className={styles.configRow}>
              <span className={styles.configLabel}>Token Standard</span>
              <span className={styles.configValue}>JSON Web Token (JWT) — HS256</span>
            </div>
            <div className={styles.configRow}>
              <span className={styles.configLabel}>Token Expiry Lifespan</span>
              <span className={styles.configBadge}>24 Hours Active</span>
            </div>
            <div className={styles.configRow}>
              <span className={styles.configLabel}>Environment Isolation</span>
              <span className={styles.configValue}>backend/.env (Protected & Gitignored)</span>
            </div>
            <div className={styles.configRow}>
              <span className={styles.configLabel}>Bcrypt Salt Complexity</span>
              <span className={styles.configValue}>10 Rounds (Configured in server .env)</span>
            </div>
          </div>
        </section>
      )}
      </main>

      {/* Add / Edit Project Modal */}
      {isModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => { if (!projectSaving) setIsModalOpen(false); }}>
          <div
            className={styles.modalDialogWide}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className={styles.modalHeader}>
              <div>
                <h2 className={styles.modalTitle}>
                  {editingProject ? `Edit Project: ${editingProject.title}` : 'Add Portfolio Project'}
                </h2>
                <p className={styles.modalSubtitle}>
                  Configure project metadata, external card summary, full case-study narrative, dynamic highlights, and drag-and-drop screenshot gallery.
                </p>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                disabled={projectSaving}
                onClick={() => setIsModalOpen(false)}
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className={styles.projectFormGrid}>
              {/* Row 1: Title, Category, Slug */}
              <div className={styles.formRowThree}>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Project Title *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. DriveDeal"
                    value={projectForm.title}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, title: e.target.value })
                    }
                    required
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Category *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Full Stack Platform"
                    value={projectForm.category}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, category: e.target.value })
                    }
                    required
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>URL Slug</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. drivedeal (optional)"
                    value={projectForm.slug}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, slug: e.target.value })
                    }
                  />
                  <span className={styles.fieldHelpText}>
                    Accessible at: /project/{projectForm.slug || 'slug'}
                  </span>
                </div>
              </div>

              {/* Row 2: Short Description (Outside on card) */}
              <div className={styles.inputGroup}>
                <div className={styles.labelWithBadge}>
                  <label className={styles.inputLabel}>Short Description (Homepage Card Summary) *</label>
                  <span className={styles.cardScopeBadge}>EXTERNAL CARD</span>
                </div>
                <textarea
                  className={`${styles.formInput} ${styles.formTextareaShort}`}
                  placeholder="Concise overview displayed on the homepage alternating cards and archive reel (1-3 sentences)..."
                  value={projectForm.shortDescription}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, shortDescription: e.target.value })
                  }
                  required
                />
              </div>

              {/* Row 3: Long Description (Inside on case study detail page) */}
              <div className={styles.inputGroup}>
                <div className={styles.labelWithBadge}>
                  <label className={styles.inputLabel}>Long Description (Case Study Detail Page Narrative)</label>
                  <span className={styles.detailScopeBadge}>DEDICATED DETAIL PAGE</span>
                </div>
                <textarea
                  className={`${styles.formInput} ${styles.formTextareaLong}`}
                  placeholder="Full engineering story, architectural decisions, problem space, and technical implementation displayed on the dedicated project page..."
                  value={projectForm.longDescription}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, longDescription: e.target.value })
                  }
                />
              </div>

              {/* Row 4: Technologies & Links */}
              <div className={styles.formRowThree}>
                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Technologies Used</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="React, Node.js, Express, MongoDB, Cloudinary"
                    value={projectForm.technologies}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, technologies: e.target.value })
                    }
                  />
                  <span className={styles.fieldHelpText}>Separate technologies with commas</span>
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>Live Deployment URL (Web)</label>
                  <input
                    type="url"
                    className={styles.formInput}
                    placeholder="https://..."
                    value={projectForm.liveUrl}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, liveUrl: e.target.value })
                    }
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>App Link (Play Store / App Store / APK)</label>
                  <input
                    type="url"
                    className={styles.formInput}
                    placeholder="https://play.google.com/... or https://..."
                    value={projectForm.appUrl}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, appUrl: e.target.value })
                    }
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>GitHub Repository URL</label>
                  <input
                    type="url"
                    className={styles.formInput}
                    placeholder="https://github.com/..."
                    value={projectForm.githubUrl}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, githubUrl: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Section: Key Architecture Points & Highlights */}
              <div className={styles.projectFormSection}>
                <div className={styles.sectionHeaderLine}>
                  <h3 className={styles.sectionSubTitle}>Architecture Highlights &amp; Key Points</h3>
                  <span className={styles.pointsCountBadge}>{projectForm.points.length} Points</span>
                </div>
                <p className={styles.fieldHelpText}>
                  Add technical highlights and accomplishments that render as bulleted editorial points on the project detail page.
                </p>

                <div className={styles.addPointBox}>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Engineered real-time WebSocket vehicle state synchronizer handling 100+ events/sec"
                    value={newPointInput}
                    onChange={(e) => setNewPointInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddProjectPoint();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className={styles.addPointBtn}
                    onClick={handleAddProjectPoint}
                  >
                    <Plus size={14} />
                    <span>Add Point</span>
                  </button>
                </div>

                {projectForm.points.length > 0 && (
                  <div className={styles.pointsListWrap}>
                    {projectForm.points.map((pt, pIdx) => (
                      <div key={pIdx} className={styles.pointRow}>
                        <span className={styles.pointIndex}>#{String(pIdx + 1).padStart(2, '0')}</span>
                        <span className={styles.pointContent}>{pt}</span>
                        <button
                          type="button"
                          className={styles.pointRemoveBtn}
                          onClick={() => handleRemoveProjectPoint(pIdx)}
                          title="Remove highlight"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section: Multi-Image Visual Gallery & Drag & Drop Reordering */}
              <div className={styles.projectFormSection}>
                <div className={styles.sectionHeaderLine}>
                  <h3 className={styles.sectionSubTitle}>Project Photos &amp; Screenshots</h3>
                  <span className={styles.imagesCountBadge}>{projectImages.length} Images</span>
                </div>
                <p className={styles.fieldHelpText}>
                  Upload high-resolution screenshots. <strong>Drag &amp; drop images below to reorder</strong>. The very first image (Slot #01) serves as the primary cover on the homepage and header banner.
                </p>

                {/* Dropzone */}
                <div
                  className={`${styles.imagesDropzone} ${
                    imagesDropzoneActive ? styles.imagesDropzoneActive : ''
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setImagesDropzoneActive(true);
                  }}
                  onDragLeave={() => setImagesDropzoneActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setImagesDropzoneActive(false);
                    if (e.dataTransfer.files) {
                      handleProjectFilesSelected(e.dataTransfer.files);
                    }
                  }}
                  onClick={() => projectImagesFileInputRef.current?.click()}
                >
                  <input
                    ref={projectImagesFileInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    className={styles.hiddenFileInput}
                    onChange={(e) => {
                      if (e.target.files) {
                        handleProjectFilesSelected(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                  <UploadCloud size={28} className={styles.dropzoneIcon} />
                  <p className={styles.dropzoneTitle}>
                    Drag &amp; drop screenshot images here, or <span>Browse files</span>
                  </p>
                  <span className={styles.dropzoneHint}>
                    PNG, JPG, WEBP up to 10MB each · Up to 30 images supported
                  </span>
                </div>

                {/* Image Gallery Drag & Drop Grid */}
                {projectImages.length > 0 && (
                  <div className={styles.imageGalleryGrid}>
                    {projectImages.map((img, imgIdx) => {
                      const isImgDragging = draggedImageIndex === imgIdx;
                      const isImgDragOver = dragOverImageIndex === imgIdx;
                      const isCover = imgIdx === 0;

                      return (
                        <div
                          key={img.id}
                          draggable={true}
                          onDragStart={(e) => handleImageDragStart(e, imgIdx)}
                          onDragOver={(e) => handleImageDragOver(e, imgIdx)}
                          onDragLeave={(e) => handleImageDragLeave(e, imgIdx)}
                          onDrop={(e) => handleImageDrop(e, imgIdx)}
                          onDragEnd={handleImageDragEnd}
                          className={`${styles.imageReorderCard} ${
                            isImgDragging ? styles.imageCardDragging : ''
                          } ${isImgDragOver ? styles.imageCardDragOver : ''} ${
                            isCover ? styles.imageCoverCard : ''
                          }`}
                        >
                          <div className={styles.imageGripBar} title="Drag to reorder position">
                            <GripVertical size={13} />
                            <span className={styles.imageSlotBadge}>
                              {isCover ? '★ Cover 01' : `#${String(imgIdx + 1).padStart(2, '0')}`}
                            </span>
                          </div>

                          <div className={styles.imagePreviewWrap}>
                            <img
                              src={img.url}
                              alt={img.caption || `Screenshot ${imgIdx + 1}`}
                              className={styles.imagePreviewImg}
                            />
                            {img.isLocal && (
                              <span className={styles.imageStagedPill}>New Upload</span>
                            )}
                          </div>

                          <button
                            type="button"
                            className={styles.removeImageBtn}
                            onClick={() => handleRemoveProjectImage(imgIdx)}
                            title="Remove photo"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className={styles.modalFooterActions}>
                <button
                  type="button"
                  className={styles.cancelModalBtn}
                  disabled={projectSaving}
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={projectSaving}
                  className={styles.submitModalBtn}
                >
                  {projectSaving ? (
                    <>
                      <RefreshCw size={14} className={styles.spinningIcon} />
                      <span>{projectUploadProgress || 'Preparing project...'}</span>
                    </>
                  ) : editingProject ? (
                    <>
                      <Check size={14} />
                      <span>Save Changes ↗</span>
                    </>
                  ) : (
                    <>
                      <Plus size={14} />
                      <span>Publish Project ↗</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Skill Modal */}
      {isSkillModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsSkillModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingSkill ? `Edit Skill: ${editingSkill.name}` : 'Add New Skill to Arsenal'}
              </h3>
              <button
                type="button"
                className={styles.closeModalBtn}
                onClick={() => setIsSkillModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSkill} className={styles.modalForm}>
              {/* Skill Name */}
              <div className={styles.inputGroup}>
                <label htmlFor="skill-name" className={styles.inputLabel}>
                  Skill / Technology Name *
                </label>
                <input
                  id="skill-name"
                  type="text"
                  className={styles.formInput}
                  placeholder="e.g. React.js, Docker, Python, PostgreSQL"
                  value={skillForm.name}
                  onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
                  required
                  autoFocus
                />
              </div>

              {/* Styled Category Dropdown */}
              <div className={styles.inputGroup}>
                <label className={styles.inputLabel}>
                  Section / Category *
                </label>
                <div className={styles.customSelectWrapper}>
                  <button
                    type="button"
                    className={`${styles.customSelectTrigger} ${isCategoryDropdownOpen ? styles.selectTriggerActive : ''}`}
                    onClick={() => setIsCategoryDropdownOpen((prev) => !prev)}
                  >
                    <span>{skillForm.category}</span>
                    <ChevronDown
                      size={15}
                      className={`${styles.selectChevron} ${isCategoryDropdownOpen ? styles.selectChevronOpen : ''}`}
                    />
                  </button>

                  {isCategoryDropdownOpen && (
                    <ul className={styles.customSelectList}>
                      {TECH_CATEGORIES.map((cat) => (
                        <li
                          key={cat}
                          className={`${styles.customSelectOption} ${skillForm.category === cat ? styles.customSelectOptionActive : ''}`}
                          onClick={() => {
                            setSkillForm((prev) => ({ ...prev, category: cat }));
                            setIsCategoryDropdownOpen(false);
                          }}
                        >
                          <span>{cat}</span>
                          {skillForm.category === cat && (
                            <Check size={14} className={styles.selectOptionCheck} />
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {skillForm.category === 'Other / Custom' && (
                  <div className={styles.customCategoryInputBox}>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="Type custom section name (e.g. System Design, Web3, DevOps)"
                      value={skillForm.customCategory}
                      onChange={(e) => setSkillForm({ ...skillForm, customCategory: e.target.value })}
                      required
                    />
                  </div>
                )}
                <span className={styles.fieldHelp}>
                  Section under which this technology tile will appear on the portfolio.
                </span>
              </div>

              {/* 1:1 Square Icon Upload */}
              <div className={styles.inputGroup}>
                <label className={styles.inputLabel}>Skill Icon / Logo (1:1 Square)</label>
                
                <div className={styles.ratioNoticePill}>
                  <Info size={13} className={styles.ratioNoticeIcon} />
                  <span><strong>Format Requirement:</strong> 1:1 Square ratio (e.g. 256×256px). Transparent PNG, SVG, or WEBP recommended.</span>
                </div>

                <div className={styles.iconUploadContainer}>
                  {/* Square 1:1 Preview */}
                  <div className={styles.iconSquarePreviewBox}>
                    {pendingSkillIconPreview ? (
                      <img src={pendingSkillIconPreview} alt="Preview" className={styles.iconSquarePreviewImg} />
                    ) : skillForm.iconUrl && !removeSkillIcon ? (
                      <img src={skillForm.iconUrl} alt="Existing" className={styles.iconSquarePreviewImg} />
                    ) : (
                      <div className={styles.iconPlaceholderBox}>
                        <span className={styles.iconPlaceholderEmblem}>✦</span>
                        <span className={styles.iconPlaceholderText}>1:1</span>
                      </div>
                    )}
                  </div>

                  {/* Upload Controls */}
                  <div className={styles.iconUploadControls}>
                    <input
                      ref={skillIconInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleSkillIconChange}
                      className={styles.hiddenFileInput}
                    />
                    <button
                      type="button"
                      className={styles.uploadTriggerBtn}
                      onClick={() => skillIconInputRef.current?.click()}
                    >
                      <UploadCloud size={14} />
                      <span>{pendingSkillIconFile || (skillForm.iconUrl && !removeSkillIcon) ? 'Change Icon (1:1)' : 'Upload 1:1 Icon'}</span>
                    </button>

                    {(pendingSkillIconFile || (skillForm.iconUrl && !removeSkillIcon)) && (
                      <button
                        type="button"
                        className={styles.removeIconBtn}
                        onClick={() => {
                          openConfirmDialog({
                            title: 'Remove Skill Icon?',
                            itemName: skillForm.name || 'Custom Icon',
                            message: 'Are you sure you want to remove the custom 1:1 icon for this skill? The card will display the authentic red bullet indicator instead.',
                            confirmLabel: 'Remove Icon',
                            onConfirm: () => handleRemoveSkillIcon(),
                          });
                        }}
                      >
                        <Trash2 size={13} />
                        <span>Remove Icon</span>
                      </button>
                    )}
                  </div>
                </div>
                <span className={styles.fieldHelp}>
                  If left empty, the portfolio displays an authentic red bullet indicator.
                </span>
              </div>

              {/* Also add in About Section Feature Card */}
              <div className={styles.aboutToggleCard}>
                <div className={styles.aboutToggleHeader}>
                  <label className={styles.aboutCheckboxLabel}>
                    <input
                      type="checkbox"
                      checked={skillForm.showInAbout}
                      onChange={(e) => {
                        const willBeChecked = e.target.checked;
                        if (willBeChecked) {
                          const alreadyInAbout = editingSkill?.showInAbout;
                          if (!alreadyInAbout && currentAboutCount >= 4) {
                            toast.error(
                              'Maximum 4 skills can be featured in the About section. Please uncheck another skill first.'
                            );
                            return;
                          }
                        }
                        setSkillForm((prev) => ({
                          ...prev,
                          showInAbout: willBeChecked,
                        }));
                      }}
                      className={styles.aboutCheckbox}
                    />
                    <span className={styles.aboutCheckboxCustom}>
                      {skillForm.showInAbout && <Check size={12} strokeWidth={3} />}
                    </span>
                    <span className={styles.aboutCheckboxTitle}>
                      Also add in About section
                    </span>
                  </label>
                  <span
                    className={`${styles.aboutCountBadge} ${
                      currentAboutCount >= 4 && !skillForm.showInAbout ? styles.aboutCountBadgeFull : ''
                    }`}
                  >
                    {currentAboutCount} / 4 Slots Used
                  </span>
                </div>

                {skillForm.showInAbout && (
                  <div className={styles.aboutSubtitleBox}>
                    <label htmlFor="about-subtitle" className={styles.inputLabelSmall}>
                      Subtitle / Domain Tag (e.g. INTERFACES, SERVICES, DATA, SYSTEMS)
                    </label>
                    <input
                      id="about-subtitle"
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. INTERFACES, SERVICES, DATA, SYSTEMS"
                      value={skillForm.aboutSubtitle}
                      onChange={(e) =>
                        setSkillForm({
                          ...skillForm,
                          aboutSubtitle: e.target.value.toUpperCase(),
                        })
                      }
                      maxLength={15}
                    />
                    <span className={styles.fieldHelpSmall}>
                      Displayed as uppercase category subtitle beneath the skill in the About 4-column highlight bar.
                    </span>
                  </div>
                )}
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setIsSkillModalOpen(false)}
                  disabled={skillSaving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={skillSaving}
                >
                  {skillSaving ? 'Saving Skill...' : editingSkill ? 'Update Skill ↗' : 'Add Skill ↗'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Certificate Modal */}
      {isCertModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsCertModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingCert ? `Edit Certificate: ${editingCert.title}` : 'Upload & Register Certificate'}
              </h3>
              <button
                type="button"
                className={styles.closeModalBtn}
                onClick={() => setIsCertModalOpen(false)}
                aria-label="Close certificate modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCert} className={styles.modalForm}>
              {/* Title */}
              <div className={styles.inputGroup}>
                <label htmlFor="cert-title" className={styles.inputLabel}>
                  Certificate Title *
                </label>
                <input
                  id="cert-title"
                  type="text"
                  className={styles.formInput}
                  placeholder="e.g. Full Stack Web Development or Python for Data Science"
                  value={certForm.title}
                  onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
                  required
                  autoFocus
                />
              </div>

              {/* Issued By */}
              <div className={styles.inputGroup}>
                <label htmlFor="cert-issued" className={styles.inputLabel}>
                  Issued By / Organization *
                </label>
                <input
                  id="cert-issued"
                  type="text"
                  className={styles.formInput}
                  placeholder="e.g. Coursera / DeepLearning.AI, HackerRank, Udemy, Meta, Google"
                  value={certForm.issuedBy}
                  onChange={(e) => setCertForm({ ...certForm, issuedBy: e.target.value })}
                  required
                />
              </div>

              {/* Domain Category & Year */}
              <div className={styles.formRowTwoCol}>
                <div className={styles.inputGroup}>
                  <label htmlFor="cert-category" className={styles.inputLabel}>
                    Domain / Field
                  </label>
                  <input
                    id="cert-category"
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Web Development, ML, Cloud"
                    value={certForm.category}
                    onChange={(e) => setCertForm({ ...certForm, category: e.target.value })}
                  />
                </div>

                <div className={styles.inputGroup}>
                  <label htmlFor="cert-year" className={styles.inputLabel}>
                    Year / Period
                  </label>
                  <input
                    id="cert-year"
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. 2025 or Aug 2025"
                    value={certForm.year}
                    onChange={(e) => setCertForm({ ...certForm, year: e.target.value })}
                  />
                </div>
              </div>

              {/* Verification URL */}
              <div className={styles.inputGroup}>
                <label htmlFor="cert-url" className={styles.inputLabel}>
                  Credential / Verification Link (Optional)
                </label>
                <input
                  id="cert-url"
                  type="text"
                  className={styles.formInput}
                  placeholder="e.g. https://coursera.org/verify/... or Google Drive URL"
                  value={certForm.credentialUrl}
                  onChange={(e) => setCertForm({ ...certForm, credentialUrl: e.target.value })}
                />
                <span className={styles.fieldHelp}>
                  If provided, an external link arrow on your portfolio card will open this verification badge in a new tab.
                </span>
              </div>

              {/* Certificate Image Dropzone */}
              <div className={styles.inputGroup}>
                <label className={styles.inputLabel}>
                  Certificate Image *
                </label>

                <div className={styles.ratioNoticePill}>
                  <Info size={13} className={styles.ratioNoticeIcon} />
                  <span><strong>Recommended Aspect Ratio:</strong> Standard landscape certificate (~4:3 ratio). PNG, JPG, or WEBP under 5MB.</span>
                </div>

                <div
                  className={`${styles.certDropzone} ${certDragOver ? styles.certDropzoneActive : ''} ${
                    pendingCertFile || certForm.imageUrl ? styles.certDropzoneHasFile : ''
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setCertDragOver(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setCertDragOver(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setCertDragOver(false);
                    if (e.dataTransfer.files?.[0]) {
                      handleCertFileSelect(e.dataTransfer.files[0]);
                    }
                  }}
                  onClick={() => certFileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      certFileInputRef.current?.click();
                    }
                  }}
                >
                  <input
                    ref={certFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        handleCertFileSelect(e.target.files[0]);
                      }
                      e.target.value = '';
                    }}
                    className={styles.hiddenFileInput}
                  />

                  {pendingCertPreview || certForm.imageUrl ? (
                    <div className={styles.certPreviewBox}>
                      <img
                        src={pendingCertPreview || certForm.imageUrl}
                        alt="Certificate Preview"
                        className={styles.certPreviewImg}
                      />
                      <div className={styles.certPreviewOverlay}>
                        <UploadCloud size={16} />
                        <span>Click or drop image to replace certificate</span>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.certDropzonePlaceholder}>
                      <UploadCloud size={24} className={styles.certPlaceholderIcon} />
                      <span className={styles.certPlaceholderTitle}>
                        Click to browse or drop certificate image here
                      </span>
                      <span className={styles.certPlaceholderSubtitle}>
                        Crisp WebP, PNG, or JPG up to 5MB
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setIsCertModalOpen(false)}
                  disabled={certSaving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={certSaving}
                >
                  {certSaving ? 'Uploading Certificate...' : editingCert ? 'Update Certificate ↗' : 'Publish Certificate ↗'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Destructive Confirmation Modal */}
      {confirmDialog.isOpen && (
        <div className={styles.confirmModalOverlay} onClick={closeConfirmDialog}>
          <div
            className={styles.confirmModalCard}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
          >
            <div className={styles.confirmModalGlow} aria-hidden="true" />

            <div className={styles.confirmModalHeader}>
              <div className={styles.confirmIconWrap}>
                <AlertTriangle size={18} className={styles.confirmAlertIcon} />
              </div>
              <div className={styles.confirmTitleWrap}>
                <span className={styles.confirmEyebrow}>Action Confirmation</span>
                <h3 id="confirm-modal-title" className={styles.confirmModalTitle}>
                  {confirmDialog.title}
                </h3>
              </div>
              <button
                type="button"
                className={styles.confirmCloseBtn}
                onClick={closeConfirmDialog}
                aria-label="Close confirmation dialog"
              >
                <X size={15} />
              </button>
            </div>

            <div className={styles.confirmModalBody}>
              {confirmDialog.itemName && (
                <div className={styles.confirmTargetBox}>
                  <span className={styles.confirmTargetLabel}>Target:</span>
                  <span className={styles.confirmTargetName}>{confirmDialog.itemName}</span>
                </div>
              )}
              <p className={styles.confirmMessageText}>{confirmDialog.message}</p>
            </div>

            <div className={styles.confirmModalActions}>
              <button
                type="button"
                className={styles.confirmCancelBtn}
                onClick={closeConfirmDialog}
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.confirmProceedBtn}
                onClick={() => {
                  const callback = confirmDialog.onConfirm;
                  closeConfirmDialog();
                  if (typeof callback === 'function') {
                    callback();
                  }
                }}
              >
                <Trash2 size={13} />
                <span>{confirmDialog.confirmLabel || 'Yes, Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;
