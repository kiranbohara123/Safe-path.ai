import { Router } from 'express';
import {
  addGuardian,
  getMyGuardians,
  updateGuardian,
  deleteGuardian,
  toggleTracking,
  getShareLink,
} from './guardian.controller';
import { protect } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { addGuardianSchema, updateGuardianSchema } from './guardian.schema';

const router = Router();

router.use(protect);

/**
 * @swagger
 * /api/v1/guardians:
 *   get:
 *     summary: Get all guardians for current user
 *     tags: [Guardians]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of guardians
 */
router.get('/', getMyGuardians);

/**
 * @swagger
 * /api/v1/guardians:
 *   post:
 *     summary: Add a new guardian
 *     tags: [Guardians]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - relationship
 *               - phone
 *             properties:
 *               name:
 *                 type: string
 *               relationship:
 *                 type: string
 *               phone:
 *                 type: string
 *               email:
 *                 type: string
 *     responses:
 *       201:
 *         description: Guardian created
 */
router.post('/', validate(addGuardianSchema), addGuardian);

/**
 * @swagger
 * /api/v1/guardians/{id}:
 *   patch:
 *     summary: Update a guardian
 *     tags: [Guardians]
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
 *             properties:
 *               name:
 *                 type: string
 *               relationship:
 *                 type: string
 *               phone:
 *                 type: string
 *               email:
 *                 type: string
 *               isTracking:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Guardian updated
 */
router.patch('/:id', validate(updateGuardianSchema), updateGuardian);

/**
 * @swagger
 * /api/v1/guardians/{id}:
 *   delete:
 *     summary: Remove a guardian
 *     tags: [Guardians]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Guardian removed
 */
router.delete('/:id', deleteGuardian);

/**
 * @swagger
 * /api/v1/guardians/{id}/toggle-tracking:
 *   patch:
 *     summary: Toggle live location tracking for a guardian
 *     tags: [Guardians]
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
 *         description: Tracking toggled
 */
router.patch('/:id/toggle-tracking', toggleTracking);

/**
 * @swagger
 * /api/v1/guardians/{id}/share-link:
 *   get:
 *     summary: Get a shareable tracking link for a guardian
 *     tags: [Guardians]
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
 *         description: Share link generated
 */
router.get('/:id/share-link', getShareLink);

export default router;
