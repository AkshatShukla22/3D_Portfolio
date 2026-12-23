import express from 'express';
import multer from 'multer';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import { getExperience, saveExperience, reorderExperience, deleteExperience } from '../controllers/experienceController.js';

const router = express.Router();
const logoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 }, fileFilter(req, file, callback) {
  const accepted = ['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype);
  callback(accepted ? null : new Error('Use a PNG, JPG or WEBP logo under 2 MB.'), accepted);
} }).single('logo');
const parseLogo = (req, res, next) => logoUpload(req, res, error => error ? res.status(400).json({ success: false, message: error.code === 'LIMIT_FILE_SIZE' ? 'Logo must be 2 MB or smaller.' : error.message }) : next());

router.get('/', getExperience);
router.post('/', protect, requireAdmin, parseLogo, saveExperience);
router.put('/reorder', protect, requireAdmin, reorderExperience);
router.put('/:id', protect, requireAdmin, parseLogo, saveExperience);
router.delete('/:id', protect, requireAdmin, deleteExperience);
export default router;
