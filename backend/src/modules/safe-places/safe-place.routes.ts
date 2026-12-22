import { Router } from 'express';
import { getNearbySafePlaces, addSafePlace, getSafePlaceById } from './safe-place.controller';
import { protect, restrictTo } from '../../middlewares/auth.middleware';
import { Role } from '../users/user.model';
import { validate } from '../../middlewares/validate.middleware';
import { addSafePlaceSchema, getNearbySafePlacesQuerySchema } from './safe-place.schema';

const router = Router();

/**
 * @swagger
 * /api/v1/safe-places/nearby:
 *   get:
 *     summary: Find nearby safe places
 *     tags: [SafePlaces]
 *     parameters:
 *       - in: query
 *         name: lng
 *         required: true
 *         schema:
 *           type: number
 *       - in: query
 *         name: lat
 *         required: true
 *         schema:
 *           type: number
 *       - in: query
 *         name: distance
 *         schema:
 *           type: number
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of nearby safe places
 *       400:
 *         description: Validation error
 */
router.get('/nearby', validate(getNearbySafePlacesQuerySchema), getNearbySafePlaces);

/**
 * @swagger
 * /api/v1/safe-places/{id}:
 *   get:
 *     summary: Get a safe place by ID
 *     tags: [SafePlaces]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Safe place details
 *       404:
 *         description: Safe place not found
 */
router.get('/:id', getSafePlaceById);

// Protected routes
router.use(protect);

/**
 * @swagger
 * /api/v1/safe-places:
 *   post:
 *     summary: Add a new safe place (Admin/Moderator)
 *     tags: [SafePlaces]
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
 *               - type
 *               - address
 *               - longitude
 *               - latitude
 *             properties:
 *               name:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [police, hospital, pharmacy, safe_shelter, transit_booth]
 *               address:
 *                 type: string
 *               longitude:
 *                 type: number
 *               latitude:
 *                 type: number
 *               phone:
 *                 type: string
 *               isOpen24Hours:
 *                 type: boolean
 *               features:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Safe place created successfully
 *       400:
 *         description: Validation error
 *       403:
 *         description: Forbidden
 */
router.post('/', restrictTo(Role.ADMIN, Role.MODERATOR), validate(addSafePlaceSchema), addSafePlace);

export default router;
