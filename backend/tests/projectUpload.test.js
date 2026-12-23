import test from 'node:test';
import assert from 'node:assert/strict';
import multer from 'multer';
import { errorHandler } from '../middleware/errorMiddleware.js';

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
