import express from 'express';
import multer from 'multer';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import { getEducation, saveEducation, deleteEducation, reorderEducation } from '../controllers/educationController.js';

const router = express.Router();
const logoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 }, fileFilter(req, file, callback) {
  callback(['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype) ? null : new Error('Use a PNG, JPG or WEBP logo under 2 MB.'), ['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype));
} }).single('logo');
const parseLogo = (req, res, next) => logoUpload(req, res, error => error ? res.status(400).json({ success: false, message: error.code === 'LIMIT_FILE_SIZE' ? 'Logo must be 2 MB or smaller.' : error.message }) : next());
router.get('/', getEducation);
router.post('/', protect, requireAdmin, parseLogo, saveEducation);
router.put('/reorder', protect, requireAdmin, reorderEducation);
router.put('/:id', protect, requireAdmin, parseLogo, saveEducation);
router.delete('/:id', protect, requireAdmin, deleteEducation);
export default router;
