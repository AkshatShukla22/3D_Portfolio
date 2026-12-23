import express from 'express';
import {
  adminLogin,
  verifyAdminSession,
  login,
  register,
  getMe,
} from '../controllers/authController.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Admin portal direct password authentication & session verification
router.post('/admin-login', adminLogin);
router.get('/verify-session', protect, requireAdmin, verifyAdminSession);

// Standard auth endpoints
router.post('/login', login);
router.post('/register', register);
router.get('/me', protect, getMe);

export default router;
