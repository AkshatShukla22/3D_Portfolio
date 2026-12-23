import mongoose from 'mongoose';
import { countWords, EDUCATION_STATUSES } from '../utils/educationValidation.js';

const schema = new mongoose.Schema({
  institution: { type: String, required: true, trim: true, maxlength: 70 },
  degree: { type: String, required: true, trim: true, maxlength: 70 },
  fieldOfStudy: { type: String, trim: true, default: '', maxlength: 60 },
  status: { type: String, enum: EDUCATION_STATUSES, default: 'Completed' },
  startYear: { type: String, default: '' },
  endYear: { type: String, default: '' },
  summary: { type: String, default: '', maxlength: 240, validate: value => countWords(value) <= 35 },
  highlights: { type: [String], default: [], validate: values => values.length <= 4 && values.every(value => value.length <= 32) },
  logoUrl: { type: String, default: '' },
  logoCloudinaryId: { type: String, default: '' },
  order: { type: Number, default: 0 },
}, { timestamps: true });
schema.index({ order: 1, createdAt: 1 });
export default mongoose.model('Education', schema);
