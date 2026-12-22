import { Router } from 'express';
import { getSavedLocations, addSavedLocation, deleteSavedLocation } from './saved-location.controller';
import { protect } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { saveLocationSchema } from './saved-location.schema';

const router = Router();

router.use(protect);

/**
 * @swagger
 * /api/v1/saved-locations:
 *   get:
 *     summary: Get all saved locations for the user
 *     tags: [SavedLocations]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of saved locations
 */
router.get('/', getSavedLocations);

/**
 * @swagger
 * /api/v1/saved-locations:
 *   post:
 *     summary: Add a new saved location
 *     tags: [SavedLocations]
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
 *               - address
 *               - longitude
 *               - latitude
 *             properties:
 *               name:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [home, work, custom]
 *               address:
 *                 type: string
 *               longitude:
 *                 type: number
 *               latitude:
 *                 type: number
 *     responses:
 *       201:
 *         description: Saved location created
 *       400:
 *         description: Validation error
 */
router.post('/', validate(saveLocationSchema), addSavedLocation);

/**
 * @swagger
 * /api/v1/saved-locations/{id}:
 *   delete:
 *     summary: Delete a saved location
 *     tags: [SavedLocations]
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
 *         description: Saved location deleted
 *       404:
 *         description: Not found
 */
router.delete('/:id', deleteSavedLocation);

export default router;
