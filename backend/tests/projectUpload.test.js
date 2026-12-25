import test from 'node:test';
import assert from 'node:assert/strict';
import multer from 'multer';
import sharp from 'sharp';
import Project from '../models/Project.js';
import cloudinary from '../config/cloudinary.js';
import { uploadProjectImageAsset, cleanupProjectImageAssets } from '../controllers/projectController.js';
import { errorHandler } from '../middleware/errorMiddleware.js';

const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(data) { this.data = data; return this; },
});

test('single-image upload optimizes the asset and returns its Cloudinary reference', async () => {
  const originalUpload = cloudinary.uploader.upload_stream;
  let uploadedFormat;
  cloudinary.uploader.upload_stream = (_options, callback) => ({
    async end(buffer) {
      uploadedFormat = (await sharp(buffer).metadata()).format;
      callback(null, { secure_url: 'https://example.com/new.webp', public_id: 'portfolio/projects/new' });
    },
  });
  try {
    const buffer = await sharp({ create: { width: 8, height: 8, channels: 4, background: '#fff' } }).png().toBuffer();
    const res = response();
    let error;
    await uploadProjectImageAsset({ file: { buffer, originalname: 'photo.png' } }, res, (value) => { error = value; });
    assert.equal(error, undefined);
    assert.equal(res.statusCode, 201);
    assert.equal(res.data.data.cloudinaryId, 'portfolio/projects/new');
    assert.equal(uploadedFormat, 'webp');
  } finally {
    cloudinary.uploader.upload_stream = originalUpload;
  }
});

test('staged-image cleanup preserves assets referenced by projects', async () => {
  const originalExists = Project.exists;
  const originalDestroy = cloudinary.uploader.destroy;
  const destroyed = [];
  Project.exists = async (query) => query.$or[0]['images.cloudinaryId'].endsWith('/used');
  cloudinary.uploader.destroy = async (id) => { destroyed.push(id); };
  try {
    const invalid = response();
    await cleanupProjectImageAssets({ body: { cloudinaryIds: ['other/folder/image'] } }, invalid, () => {});
    assert.equal(invalid.statusCode, 400);

    const valid = response();
    let error;
    await cleanupProjectImageAssets({ body: { cloudinaryIds: [
      'portfolio/projects/used', 'portfolio/projects/unused', 'portfolio/projects/unused',
    ] } }, valid, (value) => { error = value; });
    assert.equal(error, undefined);
    assert.equal(valid.data.deleted, 1);
    assert.deepEqual(destroyed, ['portfolio/projects/unused']);
  } finally {
    Project.exists = originalExists;
    cloudinary.uploader.destroy = originalDestroy;
  }
});

test('errorHandler transforms Multer LIMIT_UNEXPECTED_FILE into a clear 400 response', () => {
  const err = new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'images');
  let responseStatus = 200;
  let responseData = null;

  const res = {
    statusCode: 200,
    status(code) {
      responseStatus = code;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    },
  };

  errorHandler(err, {}, res, () => {});

  assert.equal(responseStatus, 400);
  assert.equal(responseData.success, false);
  assert.match(responseData.message, /Too many images uploaded at once|maximum allowed is 30 images/i);
});

test('errorHandler transforms Multer LIMIT_FILE_SIZE into a 413 payload too large response', () => {
  const err = new multer.MulterError('LIMIT_FILE_SIZE');
  let responseStatus = 200;
  let responseData = null;

  const res = {
    statusCode: 200,
    status(code) {
      responseStatus = code;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    },
  };

  errorHandler(err, {}, res, () => {});

  assert.equal(responseStatus, 413);
  assert.equal(responseData.success, false);
  assert.match(responseData.message, /10MB/i);
});
