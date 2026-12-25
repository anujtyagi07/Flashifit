import express from 'express';
import {
  createCategory,
  deleteCategory,
  listCategories,
} from '../controllers/categoryController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', listCategories);
router.post('/', protect, authorize('ADMIN'), createCategory);
router.delete('/:id', protect, authorize('ADMIN'), deleteCategory);

export default router;
