import api from '../config/api';

/**
 * Fetch hero section details from API
 * @returns {Promise<Object>}
 */
export async function getHeroData() {
  const response = await api.get('/hero');
  return response.data;
}

/**
 * Update hero section details (Admin authenticated)
 * @param {Object} payload
 * @returns {Promise<Object>}
 */
export async function updateHeroData(payload) {
  const response = await api.put('/hero', payload);
  return response.data;
}
