import express from 'express';
import { submitContact, getContacts } from '../controllers/contactController.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import { createContactRateLimit } from '../middleware/contactRateLimit.js';

const router = express.Router();

router.post('/', createContactRateLimit(), express.json({ limit: '8kb' }), submitContact);
router.get('/', protect, requireAdmin, getContacts);

export default router;
