import express from 'express';
import {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  reorderProjects,
} from '../controllers/projectController.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Reorder projects via Drag & Drop (must be placed before /:idOrSlug)
router.put('/reorder', protect, requireAdmin, reorderProjects);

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
