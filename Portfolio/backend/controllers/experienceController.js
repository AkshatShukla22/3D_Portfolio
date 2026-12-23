import mongoose from 'mongoose';
import Experience from '../models/Experience.js';
import cloudinary from '../config/cloudinary.js';
import { optimizeSquareIcon } from '../utils/imageOptimizer.js';
import { validateExperience, validateExperienceOrder } from '../utils/experienceValidation.js';
import { ensureExperienceInitialized } from '../services/experienceDefaults.js';

async function cleanup(id) {
  if (!id) return;
  try { await cloudinary.uploader.destroy(id); } catch { console.warn('[Experience] Logo cleanup failed.'); }
}

export async function getExperience(req, res, next) {
  try {
    await ensureExperienceInitialized();
    res.json({ success: true, data: await Experience.find().sort({ order: 1, createdAt: 1, _id: 1 }) });
  } catch (error) { next(error); }
}

export async function saveExperience(req, res, next) {
  let uploadedId;
  let persisted = false;
  try {
    let fields;
    try { fields = validateExperience(req.body); }
    catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    await ensureExperienceInitialized();
    let item;
    if (req.params.id) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid experience ID.' });
      item = await Experience.findById(req.params.id);
      if (!item) return res.status(404).json({ success: false, message: 'Experience entry not found.' });
    } else {
      const last = await Experience.findOne().sort({ order: -1 });
      item = new Experience({ order: (last?.order ?? -1) + 1 });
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
          const stream = cloudinary.uploader.upload_stream({ folder: 'portfolio/experience', format: 'webp' }, (error, uploaded) => error ? reject(error) : resolve(uploaded));
          stream.end(buffer);
        });
      } catch (error) {
        console.warn('[Experience] Company logo upload failed:', error?.message || 'Unknown upload error');
        return res.status(502).json({ success: false, message: 'Company logo upload failed. Check your connection and retry. Your experience changes were not saved.' });
      }
      uploadedId = result?.public_id;
      if (!result?.secure_url || !uploadedId) {
        await cleanup(uploadedId);
        return res.status(502).json({ success: false, message: 'The image service did not confirm the logo upload. Your experience changes were not saved.' });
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

export async function reorderExperience(req, res, next) {
  try {
    await ensureExperienceInitialized();
    const entries = await Experience.find().select('_id').lean();
    if (!validateExperienceOrder(req.body.orderedIds, entries.map(item => String(item._id)))) return res.status(409).json({ success: false, message: 'Experience list changed. Refresh it and retry ordering.' });
    if (entries.length) await Experience.bulkWrite(req.body.orderedIds.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { $set: { order } } } })));
    res.json({ success: true });
  } catch (error) { next(error); }
}

export async function deleteExperience(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid experience ID.' });
    await ensureExperienceInitialized();
    const entry = await Experience.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: 'Experience entry not found.' });
    await cleanup(entry.logoCloudinaryId);
    res.json({ success: true });
  } catch (error) { next(error); }
}
