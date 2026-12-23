import express from 'express';
import {
  getHero,
  updateHero,
} from '../controllers/heroController.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import { mailDeliveryConfigured } from '../services/contactEmail.js';
import Hero from '../models/Hero.js';
import { resolveContactRecipient } from '../utils/contactLinks.js';

const router = express.Router();

router.get('/contact-settings', protect, requireAdmin, async (req, res, next) => {
  try {
    const profile = await Hero.findOne().select('contactLinks contactRecipientEmail').lean();
    res.json({ success: true, data: { contactLinks: profile?.contactLinks || [], contactRecipientEmail: resolveContactRecipient(profile), emailConfigured: mailDeliveryConfigured() } });
  } catch (error) { next(error); }
});

router.get('/contact-status', protect, requireAdmin, (req, res) => {
  res.json({ success: true, data: { emailConfigured: mailDeliveryConfigured() } });
});

router.route('/')
  .get(getHero)
  .put(protect, requireAdmin, updateHero);

export default router;
