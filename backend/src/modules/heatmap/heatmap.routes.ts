import { Router } from 'express';
import { getHeatmapData } from './heatmap.controller';
import { protect } from '../../middlewares/auth.middleware';
import rateLimit from 'express-rate-limit';

const router = Router();

/**
 * Heatmap-specific rate limiter.
 * Prevents abusive geographic enumeration via rapid viewport queries.
 */
const heatmapRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many heatmap requests. Please try again later.',
    },
  },
});

/**
 * @swagger
 * /api/v1/heatmap:
 *   get:
 *     summary: Get privacy-safe aggregated heatmap cells for safety visualization
 *     tags: [Heatmap]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: minLat
 *         required: true
 *         schema:
 *           type: number
 *         description: Minimum latitude of viewport
 *       - in: query
 *         name: minLng
 *         required: true
 *         schema:
 *           type: number
 *         description: Minimum longitude of viewport
 *       - in: query
 *         name: maxLat
 *         required: true
 *         schema:
 *           type: number
 *         description: Maximum latitude of viewport
 *       - in: query
 *         name: maxLng
 *         required: true
 *         schema:
 *           type: number
 *         description: Maximum longitude of viewport
 *     responses:
 *       200:
 *         description: Privacy-safe aggregated heatmap cells
 *       400:
 *         description: Invalid viewport or oversized request
 *       401:
 *         description: Unauthorized
 *       429:
 *         description: Rate limited
 */
router.get('/', protect, heatmapRateLimiter, getHeatmapData);

export default router;
