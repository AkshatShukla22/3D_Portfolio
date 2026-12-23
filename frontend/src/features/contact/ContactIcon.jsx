import { Mail, Phone, Send, Globe } from 'lucide-react';
const icons = { email: Mail, phone: Phone, telegram: Send };
export default function ContactIcon({ type, size = 18 }) {
  const brands = {
    leetcode: <><path d="m15 3-9 9a4 4 0 0 0 0 6l3 3a4 4 0 0 0 6 0l2-2M6 12l3-3a4 4 0 0 1 6 0l2 2" /><path d="M10 15h11" /></>,
    teams: <><rect x="2" y="8" width="12" height="12" rx="2" /><path d="M5 12h6M8 12v5M15 9h6v8a3 3 0 0 1-6 0" /><circle cx="10" cy="4" r="2" /><circle cx="19" cy="5" r="2" /></>,
    discord: <><path d="M8 5 5 6 2 17l5 3 1-2h8l1 2 5-3-3-11-3-1-1 2H9L8 5Z" /><circle cx="8" cy="13" r="1" /><circle cx="16" cy="13" r="1" /><path d="M7 17c3 1 7 1 10 0" /></>,
    stackoverflow: <><path d="M4 15v6h16v-6M7 17h10M8 12l10 2M10 7l9 5M14 3l7 7" /></>,
    codepen: <><path d="m12 2 10 7v6l-10 7-10-7V9l10-7ZM12 2v7m0 6v7M2 9l10 6 10-6M2 15l10-6 10 6" /></>,
    behance: <><path d="M3 6h5a3 3 0 0 1 0 6H3m0 0h5a3 3 0 0 1 0 6H3V6ZM16 6h5M15 14h7a4 4 0 1 0-7 3c2 2 5 1 6 0" /></>,
    dribbble: <><circle cx="12" cy="12" r="10" /><path d="M8 3c5 5 7 11 8 18M3 9c6 1 12-1 16-4M4 19c3-6 9-9 18-7" /></>,
    medium: <><ellipse cx="6" cy="12" rx="5" ry="6" /><ellipse cx="16" cy="12" rx="2.5" ry="6" /><path d="M22 6v12" /></>,
    whatsapp: <><path d="M21 11.5a9 9 0 0 1-13.4 7.9L3 21l1.5-4.6A9 9 0 1 1 21 11.5Z" /><path d="m8.2 7.2 1.3 2.5-1 1c.8 1.7 2.1 3 3.8 3.8l1-1 2.5 1.3c.1 1.3-.8 2-2 2-3.6-.4-7.7-4.5-8-8 0-1.2 1.1-1.8 2.4-1.6Z" /></>,
    github: <><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-4a3.5 3.5 0 0 0-1-2.7c3.3-.4 6.7-1.6 6.7-7.3a5.7 5.7 0 0 0-1.5-4 5.3 5.3 0 0 0-.1-4S18.9-.4 16 1.5a13.4 13.4 0 0 0-7 0C6.1-.4 4.9 0 4.9 0a5.3 5.3 0 0 0-.1 4 5.7 5.7 0 0 0-1.5 4c0 5.7 3.4 6.9 6.7 7.3A3.5 3.5 0 0 0 9 18v4" /></>,
    linkedin: <><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6Z" /><path d="M2 9h4v12H2z" /><circle cx="4" cy="4" r="2" /></>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></>,
    facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3Z" />,
    youtube: <><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3Z" /></>,
    x: <><path d="M4 3h4l12 18h-4L4 3Z" /><path d="m20 3-7 8M4 21l7-8" /></>,
  };
  if (brands[type]) return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{brands[type]}</svg>;
  const Icon = icons[type] || Globe;
  return <Icon size={size} aria-hidden="true" />;
}
