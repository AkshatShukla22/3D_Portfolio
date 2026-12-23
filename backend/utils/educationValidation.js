export const EDUCATION_LIMITS = { institution: 70, degree: 70, fieldOfStudy: 60, summary: 240, summaryWords: 35, highlights: 4, highlightLength: 32 };
export const EDUCATION_STATUSES = ['Completed', 'In progress', 'Planned'];
export const countWords = value => value.trim().split(/\s+/).filter(Boolean).length;

export function validateEducation(body) {
  const result = {};
  for (const key of ['institution', 'degree', 'fieldOfStudy', 'summary']) {
    if (body[key] !== undefined && typeof body[key] !== 'string') throw new Error(`${key} must be text.`);
    result[key] = (body[key] || '').trim();
    if (result[key].length > EDUCATION_LIMITS[key]) throw new Error(`${key} must be ${EDUCATION_LIMITS[key]} characters or fewer.`);
  }
  if (!result.institution || !result.degree) throw new Error('Institute name and qualification are required.');
  if (countWords(result.summary) > EDUCATION_LIMITS.summaryWords) throw new Error('Description must be 35 words or fewer.');
  result.status = body.status || 'Completed';
  if (!EDUCATION_STATUSES.includes(result.status)) throw new Error('Choose a valid completion status.');
  for (const key of ['startYear', 'endYear']) {
    result[key] = String(body[key] || '').trim();
    if (result[key] && !/^(19|20|21)\d{2}$/.test(result[key])) throw new Error('Years must be between 1900 and 2199.');
  }
  if (result.startYear && result.endYear && Number(result.endYear) < Number(result.startYear)) throw new Error('End year cannot be earlier than start year.');
  let highlights = body.highlights || [];
  if (typeof highlights === 'string') {
    try { highlights = JSON.parse(highlights); } catch { throw new Error('Study subjects must be a list.'); }
  }
  if (!Array.isArray(highlights) || highlights.some(value => typeof value !== 'string')) throw new Error('Study subjects must be a list of text.');
  result.highlights = [...new Set(highlights.map(value => value.trim()).filter(Boolean))];
  if (result.highlights.length > 4 || result.highlights.some(value => value.length > 32)) throw new Error('Use up to four subjects, each 32 characters or fewer.');
  return result;
}

export function validateEducationOrder(ids, existingIds) {
  return Array.isArray(ids) && ids.length === existingIds.length && new Set(ids).size === ids.length
    && ids.every(id => typeof id === 'string' && existingIds.includes(id));
}
