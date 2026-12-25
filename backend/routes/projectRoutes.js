import express from 'express';
import {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  reorderProjects,
  uploadProjectImageAsset,
  cleanupProjectImageAssets,
} from '../controllers/projectController.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Reorder projects via Drag & Drop (must be placed before /:idOrSlug)
router.put('/reorder', protect, requireAdmin, reorderProjects);

// Upload each image separately so a gallery never exceeds the hosting request limit.
router.post('/images', protect, requireAdmin, upload.single('image'), uploadProjectImageAsset);
router.delete('/images', protect, requireAdmin, cleanupProjectImageAssets);

// Maximum images allowed per project gallery
const MAX_PROJECT_IMAGES = 30;

router.route('/')
  .get(getProjects)
  .post(protect, requireAdmin, upload.array('images', MAX_PROJECT_IMAGES), createProject);

router.route('/:idOrSlug')
  .get(getProject);

router.route('/:id')
  .put(protect, requireAdmin, upload.array('images', MAX_PROJECT_IMAGES), updateProject)
  .delete(protect, requireAdmin, deleteProject);

export default router;
