import express from 'express';
import {
  getSkills,
  createSkill,
  updateSkill,
  deleteSkill,
  reorderSkills,
  reorderCategories,
} from '../controllers/skillController.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.route('/')
  .get(getSkills)
  .post(protect, requireAdmin, upload.single('icon'), createSkill);

// Drag & drop reorder routes (must precede /:id to prevent route shadowing)
router.put('/reorder-skills', protect, requireAdmin, reorderSkills);
router.put('/reorder-categories', protect, requireAdmin, reorderCategories);

router.route('/:id')
  .put(protect, requireAdmin, upload.single('icon'), updateSkill)
  .delete(protect, requireAdmin, deleteSkill);

export default router;
