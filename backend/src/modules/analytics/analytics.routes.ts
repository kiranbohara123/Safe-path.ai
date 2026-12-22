import { Router } from 'express';
import { getUserDashboard, getCityAnalytics, getAdminDashboardStats, getMostDangerousRoads } from './analytics.controller';
import { protect, restrictTo } from '../../middlewares/auth.middleware';
import { Role } from '../users/user.model';

const router = Router();

router.use(protect);

/**
 * @swagger
 * /api/v1/analytics/dashboard:
 *   get:
 *     summary: Get personal dashboard analytics
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User dashboard stats, weekly trend, recent trips
 */
router.get('/dashboard', getUserDashboard);

/**
 * @swagger
 * /api/v1/analytics/city:
 *   get:
 *     summary: Get city-wide safety analytics (Admin only)
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: City-wide incident and SOS analytics
 */
router.get('/city', restrictTo(Role.ADMIN, Role.MODERATOR), getCityAnalytics);

/**
 * @swagger
 * /api/v1/analytics/admin/dashboard:
 *   get:
 *     summary: Get global system statistics (DAU, MAU, Totals)
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Global system statistics for admin dashboard
 */
router.get('/admin/dashboard', restrictTo(Role.ADMIN), getAdminDashboardStats);

/**
 * @swagger
 * /api/v1/analytics/dangerous-roads:
 *   get:
 *     summary: Get the most dangerous roads based on incident aggregation
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Top 10 most incident-prone addresses
 */
router.get('/dangerous-roads', getMostDangerousRoads);

export default router;
