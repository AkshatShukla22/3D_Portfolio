export function validateContact(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const fields = ['name', 'email', 'subject', 'message'];
  if (fields.some(field => typeof body[field] !== 'string')) return null;
  if (body.website !== undefined && (typeof body.website !== 'string' || body.website.trim())) return null;
  const value = Object.fromEntries(fields.map(field => [field, body[field].trim()]));
  if (value.name.length < 2 || value.name.length > 100 || /[\r\n\x00]/.test(value.name)) return null;
  if (value.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) return null;
  if (value.subject.length < 2 || value.subject.length > 100 || /[\r\n\x00]/.test(value.subject)) return null;
  if (value.message.length < 10 || value.message.length > 2000 || /\x00/.test(value.message)) return null;
  return value;
}
