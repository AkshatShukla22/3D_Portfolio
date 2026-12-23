export const experienceLimits = { role: 70, company: 70, employmentType: 35, location: 60, statusLabel: 40, summary: 240, summaryWords: 35, responsibilities: 4, responsibilityLength: 180, technologies: 8, technologyLength: 32 };
export const experienceWordCount = value => value.trim().split(/\s+/).filter(Boolean).length;

const formatDate = value => {
  if (!value) return '';
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)));
};

export function formatExperienceEntry(item) {
  const words = item.role.trim().split(/\s+/);
  return {
    ...item,
    id: item._id || item.id,
    period: `${formatDate(item.startDate)}${item.startDate ? ' — ' : ''}${item.current ? 'Present' : formatDate(item.endDate)}`,
    rolePrefix: words.slice(0, -1).join(' ') || words[0] || '',
    roleAccent: words.length > 1 ? words.at(-1) : '',
    status: item.statusLabel || (item.current ? 'CURRENT ROLE' : item.employmentType || 'EXPERIENCE'),
    responsibilities: item.responsibilities || [],
    technologies: item.technologies || [],
  };
}
