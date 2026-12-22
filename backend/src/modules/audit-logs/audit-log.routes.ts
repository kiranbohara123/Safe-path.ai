import { Router } from 'express';
import { getAuditLogs } from './audit-log.controller';
import { protect, restrictTo } from '../../middlewares/auth.middleware';
import { Role } from '../users/user.model';

const router = Router();

/**
 * @swagger
 * /api/v1/audit-logs:
 *   get:
 *     summary: Get system audit logs (Admin only)
 *     tags: [AuditLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *       - in: query
 *         name: resource
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Audit logs retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.get('/', protect, restrictTo(Role.ADMIN), getAuditLogs);

export default router;
