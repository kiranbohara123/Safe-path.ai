import { Router } from 'express';
import { getActiveSos, resolveSos, triggerSos, addTimelineEvent } from './sos.controller';
import { protect, restrictTo } from '../../middlewares/auth.middleware';
import { Role } from '../users/user.model';
import { validate } from '../../middlewares/validate.middleware';
import { triggerSosSchema, resolveSosSchema, addTimelineEventSchema } from './sos.schema';

const router = Router();

router.use(protect);

/**
 * @swagger
 * /api/v1/sos:
 *   post:
 *     summary: Trigger an SOS alert manually (REST fallback)
 *     tags: [SOS]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - latitude
 *               - longitude
 *             properties:
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *               batteryLevel:
 *                 type: number
 *     responses:
 *       201:
 *         description: SOS triggered
 *       400:
 *         description: Validation error
 */
router.post('/', validate(triggerSosSchema), triggerSos);

/**
 * @swagger
 * /api/v1/sos/{id}/timeline:
 *   post:
 *     summary: Add an event to the SOS timeline
 *     tags: [SOS]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - event
 *             properties:
 *               event:
 *                 type: string
 *               description:
 *                 type: string
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *     responses:
 *       200:
 *         description: Timeline updated
 */
router.post('/:id/timeline', validate(addTimelineEventSchema), addTimelineEvent);

/**
 * @swagger
 * /api/v1/sos/active:
 *   get:
 *     summary: Get all active SOS events (Admin/Moderator only)
 *     tags: [SOS]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of active SOS events
 *       403:
 *         description: Forbidden
 */
router.get('/active', restrictTo(Role.ADMIN, Role.MODERATOR), getActiveSos);

/**
 * @swagger
 * /api/v1/sos/{id}/resolve:
 *   patch:
 *     summary: Resolve an active SOS event
 *     tags: [SOS]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: SOS event resolved
 *       404:
 *         description: Active SOS event not found
 */
router.patch('/:id/resolve', validate(resolveSosSchema), resolveSos);

export default router;
