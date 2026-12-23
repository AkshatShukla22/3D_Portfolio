import mongoose from 'mongoose';
import { countExperienceWords } from '../utils/experienceValidation.js';

const schema = new mongoose.Schema({
  role: { type: String, required: true, trim: true, maxlength: 70 },
  company: { type: String, required: true, trim: true, maxlength: 70 },
  employmentType: { type: String, trim: true, default: '', maxlength: 35 },
  location: { type: String, trim: true, default: '', maxlength: 60 },
  startDate: { type: String, default: '' },
  endDate: { type: String, default: '' },
  current: { type: Boolean, default: false },
  statusLabel: { type: String, trim: true, default: '', maxlength: 40 },
  summary: { type: String, trim: true, default: '', maxlength: 240, validate: value => countExperienceWords(value) <= 35 },
  responsibilities: { type: [String], default: [], validate: values => values.length <= 4 && values.every(value => value.length <= 180) },
  technologies: { type: [String], default: [], validate: values => values.length <= 8 && values.every(value => value.length <= 32) },
  logoUrl: { type: String, default: '' },
  logoCloudinaryId: { type: String, default: '' },
  order: { type: Number, default: 0 },
}, { timestamps: true });
schema.index({ order: 1, createdAt: 1 });
export default mongoose.model('Experience', schema);
