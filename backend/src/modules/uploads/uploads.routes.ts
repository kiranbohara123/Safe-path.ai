import { Router } from 'express';
import { uploadImage } from './uploads.controller';
import { upload } from '../../config/cloudinary.config';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

/**
 * @swagger
 * /api/v1/uploads/image:
 *   post:
 *     summary: Upload an image to Cloudinary
 *     tags: [Uploads]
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
 *         description: Image uploaded successfully
 *       400:
 *         description: No file provided
 *       401:
 *         description: Unauthorized
 */
router.post('/image', protect, upload.single('image'), uploadImage);

export default router;
