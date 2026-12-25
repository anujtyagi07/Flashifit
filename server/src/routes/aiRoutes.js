import express from 'express';
import { aiShoppingAssist } from '../controllers/aiController.js';

const router = express.Router();

router.post('/assist', aiShoppingAssist);

export default router;
