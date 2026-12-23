export const CONTACT_OPTIONS = [
  ['email', 'Email'], ['phone', 'Phone'], ['whatsapp', 'WhatsApp'],
  ['github', 'GitHub'], ['linkedin', 'LinkedIn'], ['instagram', 'Instagram'],
  ['facebook', 'Facebook'], ['x', 'X / Twitter'], ['youtube', 'YouTube'],
  ['telegram', 'Telegram'], ['leetcode', 'LeetCode'], ['teams', 'Microsoft Teams'],
  ['discord', 'Discord'], ['stackoverflow', 'Stack Overflow'], ['codepen', 'CodePen'],
  ['behance', 'Behance'], ['dribbble', 'Dribbble'], ['medium', 'Medium'],
  ['website', 'Website'], ['custom', 'Custom link'],
];

export function getContactLinks(items = []) {
  return items.filter(item => item?.value?.trim()).flatMap(item => {
    const value = item.value.trim();
    const label = item.label || CONTACT_OPTIONS.find(([type]) => type === item.type)?.[1] || 'Website';
    let href;
    if (item.type === 'email') href = `mailto:${value}`;
    else if (item.type === 'phone') href = `tel:${value.replace(/[^+\d]/g, '')}`;
    else if (item.type === 'whatsapp') href = `https://wa.me/${value.replace(/\D/g, '')}`;
    else {
      try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol)) return [];
        href = url.href;
      } catch { return []; }
    }
    return [{ ...item, value, label, href, external: /^https?:/.test(href) }];
  });
}
