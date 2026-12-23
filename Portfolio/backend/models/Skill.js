import mongoose from 'mongoose';

const skillSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Skill name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Skill category/section is required'],
      trim: true,
    },
    iconUrl: {
      type: String,
      default: '',
      trim: true,
    },
    iconCloudinaryId: {
      type: String,
      default: '',
    },
    categoryOrder: {
      type: Number,
      default: 0,
    },
    order: {
      type: Number,
      default: 0,
    },
    showInAbout: {
      type: Boolean,
      default: false,
    },
    aboutSubtitle: {
      type: String,
      default: '',
      trim: true,
    },
    aboutOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Index categoryOrder, order and showInAbout for efficient grouping and sorting
skillSchema.index({ categoryOrder: 1, order: 1 });
skillSchema.index({ category: 1, order: 1 });
skillSchema.index({ showInAbout: 1, aboutOrder: 1 });

const Skill = mongoose.model('Skill', skillSchema);

export default Skill;
