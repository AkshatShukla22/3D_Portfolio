import express from 'express';
import {
  getCertificates,
  createCertificate,
  updateCertificate,
  deleteCertificate,
  reorderCertificates,
} from '../controllers/certificateController.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router
  .route('/')
  .get(getCertificates)
  .post(protect, requireAdmin, upload.single('image'), createCertificate);

// Reorder sequence via drag-and-drop (must precede /:id)
router.put('/reorder', protect, requireAdmin, reorderCertificates);

router
  .route('/:id')
  .put(protect, requireAdmin, upload.single('image'), updateCertificate)
  .delete(protect, requireAdmin, deleteCertificate);

export default router;
