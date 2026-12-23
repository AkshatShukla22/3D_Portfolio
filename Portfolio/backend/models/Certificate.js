import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Certificate title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    issuedBy: {
      type: String,
      required: [true, 'Issuing authority or organization is required'],
      trim: true,
      maxlength: [100, 'Issuer name cannot exceed 100 characters'],
    },
    category: {
      type: String,
      trim: true,
      default: 'Credential',
      maxlength: [50, 'Category cannot exceed 50 characters'],
    },
    year: {
      type: String,
      trim: true,
      default: '',
    },
    credentialUrl: {
      type: String,
      trim: true,
      default: '',
    },
    imageUrl: {
      type: String,
      required: [true, 'Certificate image is required'],
    },
    imageCloudinaryId: {
      type: String,
      default: '',
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

certificateSchema.index({ order: 1, createdAt: -1 });

export default mongoose.model('Certificate', certificateSchema);
