import express from 'express';
import { register, login, logout, getMe } from '../controllers/authController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

// Role-check verification endpoint (useful for testing & admin sanity checks)
router.get('/admin-check', protect, authorize('ADMIN'), (req, res) => {
  res.status(200).json({ ok: true, role: req.user.role });
});

export default router;
