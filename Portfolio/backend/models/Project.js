import mongoose from 'mongoose';

const projectImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    cloudinaryId: {
      type: String,
      default: '',
      trim: true,
    },
    caption: {
      type: String,
      default: '',
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, 'Project slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Project category is required'],
      trim: true,
    },
    // Short description shown on homepage project cards
    shortDescription: {
      type: String,
      default: '',
      trim: true,
    },
    // Long description shown on dedicated project details page
    longDescription: {
      type: String,
      default: '',
      trim: true,
    },
    // Kept for backward compatibility
    description: {
      type: String,
      default: '',
      trim: true,
    },
    // Multiple key points / highlights
    points: {
      type: [String],
      default: [],
    },
    technologies: {
      type: [String],
      default: [],
    },
    // Multiple images supporting drag & drop sequencing
    images: {
      type: [projectImageSchema],
      default: [],
    },
    imageUrl: {
      type: String,
      default: '',
    },
    cloudinaryId: {
      type: String,
      default: '',
    },
    liveUrl: {
      type: String,
      default: '',
      trim: true,
    },
    appUrl: {
      type: String,
      default: '',
      trim: true,
    },
    githubUrl: {
      type: String,
      default: '',
      trim: true,
    },
    isFeatured: {
      type: Boolean,
      default: true,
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

// Pre-save hook: ensure shortDescription, longDescription, and description fallback gracefully
projectSchema.pre('save', function () {
  if (!this.shortDescription && this.description) {
    this.shortDescription = this.description;
  }
  if (!this.longDescription && this.description) {
    this.longDescription = this.description;
  }
  if (!this.description && this.shortDescription) {
    this.description = this.shortDescription;
  }
  // Sync imageUrl to first image in images array if not explicitly set
  if (!this.imageUrl && Array.isArray(this.images) && this.images.length > 0) {
    this.imageUrl = this.images[0].url;
    this.cloudinaryId = this.images[0].cloudinaryId || '';
  }
});

const Project = mongoose.model('Project', projectSchema);
export default Project;
