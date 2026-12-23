import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEducation, validateEducationOrder } from '../utils/educationValidation.js';
import Education from '../models/Education.js';
import Hero from '../models/Hero.js';
import cloudinary from '../config/cloudinary.js';
import sharp from 'sharp';
import { saveEducation, reorderEducation } from '../controllers/educationController.js';

const valid = { institution: 'Institute', degree: 'B.Tech', summary: '', highlights: [] };
test('education allows optional content and normalizes subjects', () => {
  assert.equal(validateEducation(valid).status, 'Completed');
  assert.equal(validateEducation(valid).fieldOfStudy, '');
  assert.deepEqual(validateEducation({ ...valid, highlights: '[" Maths ","Maths",""]' }).highlights, ['Maths']);
});
test('education enforces layout limits, dates and completion states', () => {
  for (const body of [
    { ...valid, institution: '' }, { ...valid, degree: '' }, { ...valid, institution: 'x'.repeat(71) },
    { ...valid, summary: Array(36).fill('one').join(' ') }, { ...valid, summary: 'x'.repeat(241) },
    { ...valid, fieldOfStudy: {} }, { ...valid, status: 'unknown' }, { ...valid, startYear: '1800' },
    { ...valid, startYear: '2025', endYear: '2024' }, { ...valid, highlights: 'invalid-json' },
    { ...valid, highlights: [3] }, { ...valid, highlights: ['x'.repeat(33)] },
    { ...valid, highlights: ['a', 'b', 'c', 'd', 'e'] },
  ]) assert.throws(() => validateEducation(body));
  assert.equal(validateEducation({ ...valid, startYear: '2020', endYear: '2025', status: 'In progress' }).endYear, '2025');
});
test('reordering requires the exact current unique set of IDs', () => {
  assert.equal(validateEducationOrder(['b', 'a'], ['a', 'b']), true);
  for (const ids of [null, [], ['a'], ['a', 'a'], ['a', 'c'], ['a', 2]]) assert.equal(validateEducationOrder(ids, ['a', 'b']), false);
  assert.equal(validateEducationOrder([], []), true);
});

test('save preserves logos, uploads replacements safely, and cleans failed uploads', async () => {
  const original = { hero: Hero.findOne, find: Education.findById, bulk: Education.bulkWrite, all: Education.find, upload: cloudinary.uploader.upload_stream, destroy: cloudinary.uploader.destroy };
  const id = '00000000000000000000e001';
  const destroyed = [];
  let failSave = false, uploadError = false;
  const item = { _id: id, logoUrl: 'https://example.com/old.webp', logoCloudinaryId: 'old', async save() { if (failSave) throw new Error('Database unavailable'); } };
  Hero.findOne = () => ({ select: () => ({ lean: async () => ({ educationInitialized: true }) }) });
  Education.findById = async () => item;
  cloudinary.uploader.destroy = async value => destroyed.push(value);
  cloudinary.uploader.upload_stream = (options, callback) => ({ end(buffer) { assert.ok(buffer.length); callback(uploadError ? new Error('Upload unavailable') : null, { public_id: 'new', secure_url: 'https://example.com/new.webp' }); } });
  const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; } });
  const call = async (body, file) => {
    const res = response(); let error;
    await saveEducation({ params: { id }, body, file }, res, value => { error = value; });
    return { res, error };
  };
  try {
    assert.equal((await call(valid)).res.code, 200);
    assert.equal(item.logoCloudinaryId, 'old');
    const buffer = await sharp({ create: { width: 8, height: 8, channels: 4, background: '#fff' } }).png().toBuffer();
    uploadError = true;
    const failedUpload = await call(valid, { buffer });
    assert.equal(failedUpload.res.code, 502);
    assert.match(failedUpload.res.body.message, /logo upload failed/i);
    assert.equal(failedUpload.error, undefined);
    assert.equal(item.logoCloudinaryId, 'old');
    uploadError = false; failSave = true;
    assert.match((await call(valid, { buffer })).error.message, /Database unavailable/);
    assert.deepEqual(destroyed, ['new']);
    failSave = false; item.logoCloudinaryId = 'old';
    assert.equal((await call(valid, { buffer })).res.code, 200);
    assert.equal(item.logoCloudinaryId, 'new');
    assert.deepEqual(destroyed, ['new', 'old']);
    await call({ ...valid, removeLogo: 'true' });
    assert.equal(item.logoUrl, '');
    assert.equal(destroyed.at(-1), 'new');
    Education.find = () => ({ select: () => ({ lean: async () => [{ _id: id }] }) });
    let writes = 0;
    Education.bulkWrite = async () => { writes++; };
    const stale = response();
    await reorderEducation({ body: { orderedIds: ['unknown'] } }, stale, error => { throw error; });
    assert.equal(stale.code, 409); assert.equal(writes, 0);
    await reorderEducation({ body: { orderedIds: [id] } }, response(), error => { throw error; });
    assert.equal(writes, 1);
  } finally {
    Hero.findOne = original.hero; Education.findById = original.find; Education.find = original.all;
    Education.bulkWrite = original.bulk; cloudinary.uploader.upload_stream = original.upload; cloudinary.uploader.destroy = original.destroy;
  }
});
