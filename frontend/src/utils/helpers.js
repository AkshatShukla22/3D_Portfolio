/**
 * Utility helper functions
 */

export const formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
};

export const truncateText = (text, maxLength = 100) => {
  if (!text || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
};

/**
 * Normalizes an external or internal URL.
 * Automatically adds https:// to domain-only links (e.g. drive.google.com/...)
 * Leaves hash anchors (#contact) and root-relative paths (/resume.pdf) unchanged.
 */
export const normalizeUrl = (url) => {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return trimmed;
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
};

/**
 * Checks whether a given URL points to an external destination
 */
export const isExternalUrl = (url) => {
  if (!url) return false;
  const trimmed = String(url).trim();
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return false;
  return /^https?:\/\//i.test(trimmed) || /^(drive\.google\.com|www\.)/i.test(trimmed);
};
