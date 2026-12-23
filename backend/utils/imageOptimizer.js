import sharp from 'sharp';

/**
 * Optimizes an uploaded image buffer to modern webp format
 * @param {Buffer} buffer - Raw file buffer from Multer
 * @param {Object} options - Resizing and quality parameters
 * @returns {Promise<Buffer>} - Optimized WebP image buffer
 */
export const optimizeImage = async (buffer, { width = 1200, quality = 80 } = {}) => {
  return await sharp(buffer)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
};

/**
 * Optimizes an uploaded icon buffer to a 1:1 square with transparent alpha channel
 * @param {Buffer} buffer - Raw file buffer from Multer
 * @param {Object} options - Size and quality parameters
 * @returns {Promise<Buffer>} - 1:1 Square WebP icon buffer
 */
export const optimizeSquareIcon = async (buffer, { size = 256, quality = 90 } = {}) => {
  return await sharp(buffer)
    .resize(size, size, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .webp({ quality, alphaQuality: 90 })
    .toBuffer();
};

/**
 * Optimizes an uploaded certificate buffer to high-definition WebP for crisp legibility
 * @param {Buffer} buffer - Raw file buffer from Multer
 * @param {Object} options - Resizing and quality parameters
 * @returns {Promise<Buffer>} - High-resolution WebP certificate buffer
 */
export const optimizeCertificateImage = async (buffer, { width = 1400, quality = 85 } = {}) => {
  return await sharp(buffer)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
};

