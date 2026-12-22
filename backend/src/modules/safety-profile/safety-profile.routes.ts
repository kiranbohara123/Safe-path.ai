/**
 * SafetyProfile Routes — Phase 3A
 *
 * All routes require authentication (protect middleware).
 * Ownership is derived server-side from req.user; no :userId param is exposed.
 *
 * Mounted at: /api/v1/safety-profile
 */

import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { auditLog } from '../../middlewares/audit.middleware';
import { getMyProfile, updateMyProfile } from './safety-profile.controller';
import { updateSafetyProfileSchema } from './safety-profile.schema';

const router = Router();

// Protect all routes — authentication required
router.use(protect);

/**
 * @swagger
 * /api/v1/safety-profile:
 *   get:
 *     summary: Get current user's Personal Safety Profile
 *     tags: [SafetyProfile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Safety profile retrieved (auto-created with defaults if new)
 *       401:
 *         description: Unauthorized
 */
router.get('/', getMyProfile);

/**
 * @swagger
 * /api/v1/safety-profile:
 *   patch:
 *     summary: Update current user's Personal Safety Profile
 *     tags: [SafetyProfile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Partial update — only provided fields are changed
 *     responses:
 *       200:
 *         description: Safety profile updated
 *       400:
 *         description: Validation error (invalid enum, unknown field, etc.)
 *       401:
 *         description: Unauthorized
 */
router.patch(
  '/',
  validate(updateSafetyProfileSchema),
  auditLog('SAFETY_PROFILE_UPDATE_REQUEST', 'SafetyProfile'),
  updateMyProfile
);

export default router;
