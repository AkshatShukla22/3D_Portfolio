export const CONTACT_TYPES = ['email', 'phone', 'whatsapp', 'github', 'linkedin', 'instagram', 'facebook', 'x', 'youtube', 'telegram', 'leetcode', 'teams', 'discord', 'stackoverflow', 'codepen', 'behance', 'dribbble', 'medium', 'website', 'custom'];

export function resolveContactRecipient(profile) {
  return typeof profile?.contactRecipientEmail === 'string'
    ? profile.contactRecipientEmail.trim()
    : profile?.contactLinks?.find(link => link.type === 'email')?.value || '';
}

export function validateRecipientEmail(value) {
  if (typeof value !== 'string' || value.length > 254) throw new Error('Enter a valid message recipient email.');
  const email = value.trim();
  if (email && !/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(email)) throw new Error('Enter a valid message recipient email.');
  return email;
}

export function validateContactLinks(input) {
  if (!Array.isArray(input) || input.length > 20) throw new Error('Provide up to 20 contact links.');
  const types = new Set();
  return input.filter(item => typeof item?.value === 'string' && item.value.trim()).map(item => {
    const { type } = item;
    if (!CONTACT_TYPES.includes(type)) throw new Error('Choose a supported contact type.');
    if (type !== 'custom' && types.has(type)) throw new Error(`Only one ${type} entry is allowed.`);
    types.add(type);
    let value = item.value.trim();
    if (value.length > 1000 || /[\r\n]/.test(value)) throw new Error('Contact value is invalid.');
    if (type === 'email') {
      if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error('Enter a valid contact email.');
    } else if (type === 'phone' || type === 'whatsapp') {
      if (!/^\+?[\d ()-]+$/.test(value) || !/^\d{7,15}$/.test(value.replace(/\D/g, ''))) throw new Error('Enter a phone number with country code (7–15 digits).');
    } else {
      if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
      let url;
      try { url = new URL(value); } catch { throw new Error('Enter a valid website or social URL.'); }
      if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) throw new Error('Use a public HTTP or HTTPS link without credentials.');
      value = url.href;
    }
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 50) : '';
    if (type === 'custom' && !label) throw new Error('Custom links need a label.');
    return { type, value, label, showInHero: item.showInHero === true, showInFooter: item.showInFooter !== false };
  });
}
