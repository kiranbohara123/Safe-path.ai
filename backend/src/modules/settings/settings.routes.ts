import { Router } from 'express';
import { getMySettings, updateMySettings } from './settings.controller';
import { validate } from '../../middlewares/validate.middleware';
import { updateSettingsSchema } from './settings.schema';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.use(protect);

/**
 * @swagger
 * /api/v1/settings:
 *   get:
 *     summary: Get current user's settings
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User settings
 */
router.get('/', getMySettings);

/**
 * @swagger
 * /api/v1/settings:
 *   patch:
 *     summary: Update user settings
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/', validate(updateSettingsSchema), updateMySettings);

export default router;
