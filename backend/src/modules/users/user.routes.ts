import { Router } from 'express';
import { getProfile, updateProfile, addEmergencyContact, removeEmergencyContact, uploadProfileImage, getProfileHistory, registerFcmToken } from './user.controller';
import { protect } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { updateProfileSchema, addEmergencyContactSchema } from './user.schema';
import { registerFcmTokenSchema } from './fcm.schema';
import { upload } from '../../config/cloudinary.config';

const router = Router();

// Protect all routes after this middleware
router.use(protect);

/**
 * @swagger
 * /api/v1/users/profile:
 *   get:
 *     summary: Get current user profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile
 */
router.get('/profile', getProfile);

/**
 * @swagger
 * /api/v1/users/profile:
 *   patch:
 *     summary: Update current user profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               phoneNumber:
 *                 type: string
 *               avatarUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Profile updated
 */
router.patch('/profile', validate(updateProfileSchema), updateProfile);

/**
 * @swagger
 * /api/v1/users/profile/image:
 *   post:
 *     summary: Upload profile image
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Profile image updated
 */
router.post('/profile/image', upload.single('image'), uploadProfileImage);

/**
 * @swagger
 * /api/v1/users/profile/history:
 *   get:
 *     summary: Get user history (trips, sos, incidents)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User history aggregated
 */
router.get('/profile/history', getProfileHistory);

/**
 * @swagger
 * /api/v1/users/emergency-contacts:
 *   post:
 *     summary: Add an emergency contact
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               phone:
 *                 type: string
 *               relation:
 *                 type: string
 *     responses:
 *       201:
 *         description: Emergency contact added
 */
router.post('/emergency-contacts', validate(addEmergencyContactSchema), addEmergencyContact);

/**
 * @swagger
 * /api/v1/users/emergency-contacts/{contactId}:
 *   delete:
 *     summary: Remove an emergency contact
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: contactId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Emergency contact removed
 */
router.delete('/emergency-contacts/:contactId', removeEmergencyContact);

/**
 * @swagger
 * /api/v1/users/fcm-token:
 *   post:
 *     summary: Register FCM token for push notifications
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fcmToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token registered
 */
router.post('/fcm-token', validate(registerFcmTokenSchema), registerFcmToken);

export default router;
