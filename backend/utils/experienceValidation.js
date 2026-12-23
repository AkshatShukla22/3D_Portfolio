export const EXPERIENCE_LIMITS = { role: 70, company: 70, employmentType: 35, location: 60, statusLabel: 40, summary: 240, summaryWords: 35, responsibilities: 4, responsibilityLength: 180, technologies: 8, technologyLength: 32 };
export const countExperienceWords = value => value.trim().split(/\s+/).filter(Boolean).length;

export function validateExperience(body) {
  const result = {};
  for (const key of ['role', 'company', 'employmentType', 'location', 'statusLabel', 'summary']) {
    if (body[key] !== undefined && typeof body[key] !== 'string') throw new Error(`${key} must be text.`);
    result[key] = (body[key] || '').trim();
    if (result[key].length > EXPERIENCE_LIMITS[key]) throw new Error(`${key} must be ${EXPERIENCE_LIMITS[key]} characters or fewer.`);
  }
  if (!result.role || !result.company) throw new Error('Job title and company are required.');
  if (countExperienceWords(result.summary) > EXPERIENCE_LIMITS.summaryWords) throw new Error('Description must be 35 words or fewer.');
  for (const key of ['startDate', 'endDate']) {
    result[key] = String(body[key] || '').trim();
    if (result[key] && !/^\d{4}-(0[1-9]|1[0-2])$/.test(result[key])) throw new Error('Choose a valid month and year for each date.');
  }
  result.current = body.current === true || body.current === 'true';
  if (result.current) result.endDate = '';
  if (!result.current && result.startDate && result.endDate && result.endDate < result.startDate) throw new Error('End date cannot be earlier than start date.');
  for (const [key, limit, maxLength, label] of [
    ['responsibilities', EXPERIENCE_LIMITS.responsibilities, EXPERIENCE_LIMITS.responsibilityLength, 'contributions'],
    ['technologies', EXPERIENCE_LIMITS.technologies, EXPERIENCE_LIMITS.technologyLength, 'technologies'],
  ]) {
    let values = body[key] || [];
    if (typeof values === 'string') {
      try { values = JSON.parse(values); } catch { throw new Error(`${label} must be a list.`); }
    }
    if (!Array.isArray(values) || values.some(value => typeof value !== 'string')) throw new Error(`${label} must be a list of text.`);
    result[key] = [...new Set(values.map(value => value.trim()).filter(Boolean))];
    if (result[key].length > limit || result[key].some(value => value.length > maxLength)) throw new Error(`Use up to ${limit} ${label}, each ${maxLength} characters or fewer.`);
  }
  return result;
}

export function validateExperienceOrder(ids, existingIds) {
  return Array.isArray(ids) && ids.length === existingIds.length && new Set(ids).size === ids.length
    && ids.every(id => typeof id === 'string' && existingIds.includes(id));
}
