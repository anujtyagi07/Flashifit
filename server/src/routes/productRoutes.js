import express from 'express';
import {
  browseProducts,
  createProduct,
  deleteProduct,
  getMyProducts,
  getProductById,
  updateProduct,
  updateVariantStock,
  uploadProductImage,
} from '../controllers/productController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import { uploadMiddleware } from '../utils/uploadImage.js';

const router = express.Router();

// Public customer browse & detail routes (must come before /:id)
router.get('/browse', browseProducts);

// Store-owner inventory routes
router.get('/mine', protect, authorize('STORE'), getMyProducts);
router.post('/upload', protect, authorize('STORE'), uploadMiddleware.single('image'), uploadProductImage);
router.post('/', protect, authorize('STORE'), createProduct);
router.put('/:id', protect, authorize('STORE'), updateProduct);
router.patch('/:id/stock', protect, authorize('STORE'), updateVariantStock);
router.delete('/:id', protect, authorize('STORE'), deleteProduct);

// Public product detail route
router.get('/:id', getProductById);

export default router;
