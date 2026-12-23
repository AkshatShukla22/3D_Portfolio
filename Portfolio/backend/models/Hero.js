import mongoose from 'mongoose';

const heroSchema = new mongoose.Schema(
  {
    educationInitialized: { type: Boolean, default: false },
    experienceInitialized: { type: Boolean, default: false },
    contactRecipientEmail: { type: String, trim: true },
    contactLinks: {
      type: [{
        type: { type: String, required: true },
        value: { type: String, required: true, trim: true },
        label: { type: String, default: '', trim: true },
        showInHero: { type: Boolean, default: false },
        showInFooter: { type: Boolean, default: true },
      }],
      default: [],
    },
    firstName: {
      type: String,
      default: 'AKSHAT',
      trim: true,
    },
    lastName: {
      type: String,
      default: 'SHUKLA',
      trim: true,
    },
    name: {
      type: String,
      default: 'AKSHAT SHUKLA',
      trim: true,
    },
    title: {
      type: String,
      default: 'SOFTWARE DEVELOPER',
      trim: true,
    },
    titles: {
      type: [String],
      default: ['SOFTWARE DEVELOPER'],
    },
    shortDesc: {
      type: String,
      default:
        'I design and build scalable web applications with modern technologies, turning ideas into real digital experiences.',
      trim: true,
    },
    projectsCompleted: {
      type: String,
      default: '15+',
      trim: true,
    },
    experienceYears: {
      type: String,
      default: '1.2+',
      trim: true,
    },
    highlightText: {
      type: String,
      default: 'Focused on building impactful and user-centric web experiences.',
      trim: true,
    },
    resumeUrl: {
      type: String,
      default: '#contact',
      trim: true,
    },
    aboutDesc: {
      type: String,
      default:
        'I’m a software developer focused on building secure, responsive, and production-ready digital products—bringing together clean interfaces, scalable APIs, and thoughtful engineering decisions.',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const Hero = mongoose.model('Hero', heroSchema);
export default Hero;
