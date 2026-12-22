import { Router } from 'express';
import {
  getAllAchievements,
  getMyAchievements,
  createAchievement,
  awardAchievement,
} from './achievement.controller';
import { protect, restrictTo } from '../../middlewares/auth.middleware';
import { Role } from '../users/user.model';

const router = Router();

router.use(protect);

/**
 * @swagger
 * /api/v1/achievements:
 *   get:
 *     summary: Get all available achievements
 *     tags: [Achievements]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of achievements
 */
router.get('/', getAllAchievements);

/**
 * @swagger
 * /api/v1/achievements/my:
 *   get:
 *     summary: Get achievements unlocked by current user
 *     tags: [Achievements]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User's achievements
 */
router.get('/my', getMyAchievements);

/**
 * @swagger
 * /api/v1/achievements:
 *   post:
 *     summary: Create a new achievement (Admin only)
 *     tags: [Achievements]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - description
 *               - criteria
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               iconUrl:
 *                 type: string
 *               points:
 *                 type: integer
 *               criteria:
 *                 type: object
 *                 properties:
 *                   type:
 *                     type: string
 *                   threshold:
 *                     type: integer
 *     responses:
 *       201:
 *         description: Achievement created
 */
router.post('/', restrictTo(Role.ADMIN), createAchievement);

/**
 * @swagger
 * /api/v1/achievements/award:
 *   post:
 *     summary: Award an achievement to current user (Testing endpoint)
 *     tags: [Achievements]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - achievementId
 *             properties:
 *               achievementId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Achievement awarded
 */
router.post('/award', awardAchievement);

export default router;
