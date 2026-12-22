import { Router } from 'express';
import { submitContactMessage, getAllMessages } from './contact.controller';
import { protect, restrictTo } from '../../middlewares/auth.middleware';
import { Role } from '../users/user.model';

const router = Router();

/**
 * @swagger
 * /api/v1/contact:
 *   post:
 *     summary: Submit a contact/support message (public)
 *     tags: [Contact]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - message
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *               message:
 *                 type: string
 *     responses:
 *       201:
 *         description: Message sent
 */
router.post('/', submitContactMessage);

// Admin-only routes
router.use(protect);

/**
 * @swagger
 * /api/v1/contact/admin:
 *   get:
 *     summary: Get all contact messages (Admin only)
 *     tags: [Contact]
 *     security:
 *       - bearerAuth: []
 */
router.get('/admin', restrictTo(Role.ADMIN), getAllMessages);

export default router;
