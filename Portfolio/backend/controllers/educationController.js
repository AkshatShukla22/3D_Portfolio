import mongoose from 'mongoose';
import Education from '../models/Education.js';
import cloudinary from '../config/cloudinary.js';
import { optimizeSquareIcon } from '../utils/imageOptimizer.js';
import { validateEducation, validateEducationOrder } from '../utils/educationValidation.js';
import { ensureEducationInitialized } from '../services/educationDefaults.js';

async function cleanup(id) {
  if (!id) return;
  try { await cloudinary.uploader.destroy(id); } catch { console.warn('[Education] Logo cleanup failed.'); }
}

export async function getEducation(req, res, next) {
  try {
    await ensureEducationInitialized();
    res.json({ success: true, data: await Education.find().sort({ order: 1, createdAt: 1, _id: 1 }) });
  } catch (error) { next(error); }
}

export async function saveEducation(req, res, next) {
  let uploadedId;
  let persisted = false;
  try {
    let fields;
    try { fields = validateEducation(req.body); }
    catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    await ensureEducationInitialized();
    let item;
    if (req.params.id) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid education ID.' });
      item = await Education.findById(req.params.id);
      if (!item) return res.status(404).json({ success: false, message: 'Education entry not found.' });
    } else {
      const last = await Education.findOne().sort({ order: -1 });
      item = new Education({ order: (last?.order ?? -1) + 1 });
    }
    const oldLogoId = item.logoCloudinaryId;
    Object.assign(item, fields);
    if (req.file) {
      let buffer;
      try { buffer = await optimizeSquareIcon(req.file.buffer, { size: 128 }); }
      catch { return res.status(400).json({ success: false, message: 'We could not read that logo. Please choose a valid PNG, JPG or WEBP image.' }); }
      let result;
      try {
        result = await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream({ folder: 'portfolio/education', format: 'webp' }, (error, uploaded) => error ? reject(error) : resolve(uploaded));
          stream.end(buffer);
        });
      } catch (error) {
        console.warn('[Education] Institute logo upload failed:', error?.message || 'Unknown upload error');
        return res.status(502).json({ success: false, message: 'Institute logo upload failed. Check your connection and retry. Your education changes were not saved.' });
      }
      uploadedId = result.public_id;
      if (!result?.secure_url || !uploadedId) {
        await cleanup(uploadedId);
        return res.status(502).json({ success: false, message: 'The image service did not confirm the logo upload. Your education changes were not saved.' });
      }
      item.logoUrl = result.secure_url;
      item.logoCloudinaryId = uploadedId;
    } else if (req.body.removeLogo === 'true') {
      item.logoUrl = ''; item.logoCloudinaryId = '';
    }
    await item.save();
    persisted = true;
    if (oldLogoId && oldLogoId !== item.logoCloudinaryId) await cleanup(oldLogoId);
    res.status(req.params.id ? 200 : 201).json({ success: true, data: item });
  } catch (error) {
    if (uploadedId && !persisted) await cleanup(uploadedId);
    next(error);
  }
}

export async function reorderEducation(req, res, next) {
  try {
    await ensureEducationInitialized();
    const entries = await Education.find().select('_id').lean();
    if (!validateEducationOrder(req.body.orderedIds, entries.map(item => String(item._id)))) return res.status(409).json({ success: false, message: 'Education list changed. Refresh it and retry ordering.' });
    if (entries.length) await Education.bulkWrite(req.body.orderedIds.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { $set: { order } } } })));
    res.json({ success: true });
  } catch (error) { next(error); }
}

export async function deleteEducation(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid education ID.' });
    await ensureEducationInitialized();
    const entry = await Education.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: 'Education entry not found.' });
    await cleanup(entry.logoCloudinaryId);
    res.json({ success: true });
  } catch (error) { next(error); }
}
