import { Router } from 'express';
import {
  reportIncident,
  getNearbyIncidents,
  getTrendingIncidents,
  toggleUpvote,
  toggleDownvote,
  addComment,
  moderateIncident,
  verifyIncident,
} from './incident.controller';
import { protect, restrictTo } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  reportIncidentSchema,
  addCommentSchema,
  moderateIncidentSchema,
  verifyIncidentSchema,
} from './incident.schema';
import { Role } from '../users/user.model';

const router = Router();

// Apply auth middleware to all routes
router.use(protect);

/**
 * @swagger
 * tags:
 *   name: Incidents
 *   description: Community safety reports
 */

/**
 * @swagger
 * /api/v1/incidents:
 *   post:
 *     summary: Report a safety incident
 *     tags: [Incidents]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - type
 *               - description
 *               - longitude
 *               - latitude
 *             properties:
 *               type:
 *                 type: string
 *               description:
 *                 type: string
 *               longitude:
 *                 type: number
 *               latitude:
 *                 type: number
 *               address:
 *                 type: string
 *               mediaUrls:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Incident reported successfully
 */
router.post('/', validate(reportIncidentSchema), reportIncident);

/**
 * @swagger
 * /api/v1/incidents/nearby:
 *   get:
 *     summary: Get nearby incidents
 *     tags: [Incidents]
 *     security:
 *       - bearerAuth: []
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
 *           default: 5000
 *     responses:
 *       200:
 *         description: List of nearby incidents
 */
router.get('/nearby', restrictTo(Role.ADMIN, Role.MODERATOR), getNearbyIncidents);

/**
 * @swagger
 * /api/v1/incidents/trending:
 *   get:
 *     summary: Get trending incidents from the last 7 days (Operational Only)
 *     tags: [Incidents]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of trending incidents
 *       403:
 *         description: Forbidden
 */
router.get('/trending', restrictTo(Role.ADMIN, Role.MODERATOR), getTrendingIncidents);

/**
 * @swagger
 * /api/v1/incidents/{id}/upvote:
 *   post:
 *     summary: Toggle upvote on an incident
 *     tags: [Incidents]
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
 *         description: Upvote toggled
 */
router.post('/:id/upvote', toggleUpvote);

/**
 * @swagger
 * /api/v1/incidents/{id}/downvote:
 *   post:
 *     summary: Toggle downvote on an incident
 *     tags: [Incidents]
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
 *         description: Downvote toggled
 */
router.post('/:id/downvote', toggleDownvote);

/**
 * @swagger
 * /api/v1/incidents/{id}/comments:
 *   post:
 *     summary: Add a comment to an incident
 *     tags: [Incidents]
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
 *               - text
 *             properties:
 *               text:
 *                 type: string
 *     responses:
 *       201:
 *         description: Comment added
 */
router.post('/:id/comments', validate(addCommentSchema), addComment);

/**
 * @swagger
 * /api/v1/incidents/{id}/moderate:
 *   patch:
 *     summary: Moderate an incident (Admin/Moderator only)
 *     tags: [Incidents]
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
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, under_review, removed]
 *     responses:
 *       200:
 *         description: Incident moderated
 */
router.patch(
  '/:id/moderate',
  restrictTo(Role.ADMIN, Role.MODERATOR),
  validate(moderateIncidentSchema),
  moderateIncident
);

/**
 * @swagger
 * /api/v1/incidents/{id}/verify:
 *   patch:
 *     summary: Verify an incident (Admin/Moderator only)
 *     tags: [Incidents]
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
 *               - isVerified
 *             properties:
 *               isVerified:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Incident verification status updated
 */
router.patch(
  '/:id/verify',
  restrictTo(Role.ADMIN, Role.MODERATOR),
  validate(verifyIncidentSchema),
  verifyIncident
);

export default router;
