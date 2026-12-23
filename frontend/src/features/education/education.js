export const educationLimits = { institution: 70, degree: 70, fieldOfStudy: 60, summary: 240, summaryWords: 35 };
export const wordCount = value => value.trim().split(/\s+/).filter(Boolean).length;
export function formatEducationEntry(item) {
  return {
    ...item,
    period: item.startYear ? `${item.startYear} — ${item.endYear || (item.status === 'In progress' ? 'Present' : '')}`.replace(/ — $/, '') : item.endYear || '',
    status: item.status === 'Completed' && item.endYear ? `Completed ${item.endYear}` : item.status,
    highlights: item.highlights || [],
  };
}
