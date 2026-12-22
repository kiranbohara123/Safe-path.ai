import { Router } from 'express';
import { startTrip, completeTrip, cancelTrip, getMyTrips, getTripById } from './trip.controller';
import { protect } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { startTripSchema, updateTripStatusSchema, getTripsQuerySchema } from './trip.schema';

const router = Router();

router.use(protect);

/**
 * @swagger
 * /api/v1/trips:
 *   get:
 *     summary: Get trip history for current user
 *     tags: [Trips]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [completed, ongoing, cancelled]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Paginated trip list
 */
router.get('/', validate(getTripsQuerySchema), getMyTrips);

/**
 * @swagger
 * /api/v1/trips/{id}:
 *   get:
 *     summary: Get a specific trip by ID
 *     tags: [Trips]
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
 *         description: Trip details
 *       404:
 *         description: Trip not found
 */
router.get('/:id', getTripById);

/**
 * @swagger
 * /api/v1/trips:
 *   post:
 *     summary: Start a new trip
 *     tags: [Trips]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - originAddress
 *               - originCoordinates
 *               - destAddress
 *               - destCoordinates
 *               - distance
 *               - duration
 *               - safetyScore
 *             properties:
 *               originAddress:
 *                 type: string
 *               originCoordinates:
 *                 type: array
 *                 items:
 *                   type: number
 *               destAddress:
 *                 type: string
 *               destCoordinates:
 *                 type: array
 *                 items:
 *                   type: number
 *               distance:
 *                 type: string
 *               duration:
 *                 type: string
 *               safetyScore:
 *                 type: number
 *               transportMode:
 *                 type: string
 *                 enum: [walk, car, scooter, transit]
 *               guardianNotified:
 *                 type: boolean
 *               routeCoordinates:
 *                 type: array
 *                 items:
 *                   type: array
 *                   items:
 *                     type: number
 *     responses:
 *       201:
 *         description: Trip started
 *       400:
 *         description: Validation error
 */
router.post('/', validate(startTripSchema), startTrip);

/**
 * @swagger
 * /api/v1/trips/{id}/complete:
 *   patch:
 *     summary: Mark a trip as completed
 *     tags: [Trips]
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
 *         description: Trip completed
 *       404:
 *         description: Trip not found
 */
router.patch('/:id/complete', validate(updateTripStatusSchema), completeTrip);

/**
 * @swagger
 * /api/v1/trips/{id}/cancel:
 *   patch:
 *     summary: Cancel an ongoing trip
 *     tags: [Trips]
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
 *         description: Trip cancelled
 *       404:
 *         description: Trip not found
 */
router.patch('/:id/cancel', validate(updateTripStatusSchema), cancelTrip);

export default router;
