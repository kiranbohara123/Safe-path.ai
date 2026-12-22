import express from 'express';
import { protect } from '../../middlewares/auth.middleware';
import { evaluateRoute } from './safety-intelligence.controller';

const router = express.Router();

router.use(protect); // Require authentication

// Route Evaluation
router.post('/evaluate-route', evaluateRoute);

export default router;
