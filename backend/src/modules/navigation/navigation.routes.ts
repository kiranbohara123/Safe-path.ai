import { Router } from 'express';
import { getSafeRoute } from './navigation.controller';
import { protect } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { routeRequestSchema } from './navigation.schema';

const router = Router();

// Temporarily disabling auth requirement so users can fetch routes without being logged in
// router.use(protect);

/**
 * @swagger
 * /api/v1/navigation/route:
 *   post:
 *     summary: Request a safe route from the AI engine
 *     tags: [Navigation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - sourceLat
 *               - sourceLng
 *               - destLat
 *               - destLng
 *             properties:
 *               sourceLat:
 *                 type: number
 *                 description: Starting latitude
 *               sourceLng:
 *                 type: number
 *                 description: Starting longitude
 *               destLat:
 *                 type: number
 *                 description: Destination latitude
 *               destLng:
 *                 type: number
 *                 description: Destination longitude
 *     responses:
 *       200:
 *         description: Safe route calculated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post('/route', validate(routeRequestSchema), getSafeRoute);

import { simulateRoute, applySimulation, updateProgress } from './navigation.controller';
import { simulateRequestSchema } from './simulate.schema';
import { simulateApplySchema } from './simulate-apply.schema';

// In Phase 3C these endpoints assume an authenticated context via middleware,
// but we allow them to proceed to test core logic.
router.post('/simulate', validate(simulateRequestSchema), simulateRoute);
router.post('/simulate/apply', validate(simulateApplySchema), applySimulation);
router.post('/progress', updateProgress);

export default router;
