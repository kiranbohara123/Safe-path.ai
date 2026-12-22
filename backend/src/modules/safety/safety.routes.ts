import { Router } from 'express';
import { analyzeLocation, analyzeRoute } from './safety.controller';
import {
  startSession,
  updateState,
  updateRoute,
  endSession,
  driverAcknowledge,
  getTimeline,
  getActiveSession,
  uploadMediaChunk,
  getDriverAlerts,
} from './safety-session.controller';
import { protect } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { analyzeLocationSchema, analyzeRouteSchema } from './safety.schema';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

// Apply auth middleware to all routes
router.use(protect);

// ─── Multer config for media chunk uploads ───────────────────
const evidenceDir = path.join(__dirname, '..', '..', '..', 'uploads', 'safety-evidence');
if (!fs.existsSync(evidenceDir)) {
  fs.mkdirSync(evidenceDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, evidenceDir),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname) || '.webm'}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per chunk
  fileFilter: (_req, file, cb) => {
    const allowed = ['video/webm', 'audio/webm', 'video/mp4', 'audio/mp4', 'audio/ogg', 'video/ogg'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported media type: ${file.mimetype}`));
    }
  },
});

// ═══════════════════════════════════════════════════════════════
// Existing Safety Engine Routes
// ═══════════════════════════════════════════════════════════════

/**
 * @swagger
 * tags:
 *   name: Safety Engine
 *   description: AI-ready safety score prediction and risk analysis
 */

/**
 * @swagger
 * /safety/analyze/location:
 *   post:
 *     summary: Analyze safety of a specific location
 *     tags: [Safety Engine]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - latitude
 *               - longitude
 *             properties:
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *     responses:
 *       200:
 *         description: Safety analysis result
 */
router.post('/analyze/location', validate(analyzeLocationSchema), analyzeLocation);

/**
 * @swagger
 * /safety/analyze/route:
 *   post:
 *     summary: Analyze safety of a route
 *     tags: [Safety Engine]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - coordinates
 *             properties:
 *               coordinates:
 *                 type: array
 *                 items:
 *                   type: array
 *                   items:
 *                     type: number
 *     responses:
 *       200:
 *         description: Safety analysis result
 */
router.post('/analyze/route', validate(analyzeRouteSchema), analyzeRoute);

// ═══════════════════════════════════════════════════════════════
// Safety Session Routes
// ═══════════════════════════════════════════════════════════════

/**
 * @swagger
 * /safety/session/start:
 *   post:
 *     summary: Start a new safety navigation session
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.post('/session/start', startSession);

/**
 * @swagger
 * /safety/session/active:
 *   get:
 *     summary: Get the current active safety session
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.get('/session/active', getActiveSession);

/**
 * @swagger
 * /safety/session/driver-alerts:
 *   get:
 *     summary: Get active safety alerts for a driver
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.get('/session/driver-alerts', getDriverAlerts);

/**
 * @swagger
 * /safety/session/{id}/state:
 *   put:
 *     summary: Update safety session state (deviation, SOS, etc.)
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.put('/session/:id/state', updateState);

/**
 * @swagger
 * /safety/session/{id}/route:
 *   put:
 *     summary: Update planned route (recalculation)
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.put('/session/:id/route', updateRoute);

/**
 * @swagger
 * /safety/session/{id}/end:
 *   post:
 *     summary: End a safety session
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.post('/session/:id/end', endSession);

/**
 * @swagger
 * /safety/session/{id}/acknowledge:
 *   post:
 *     summary: Driver acknowledges a safety alert
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.post('/session/:id/acknowledge', driverAcknowledge);

/**
 * @swagger
 * /safety/session/{id}/timeline:
 *   get:
 *     summary: Get the event timeline for a safety session
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.get('/session/:id/timeline', getTimeline);

/**
 * @swagger
 * /safety/session/{id}/media-chunk:
 *   post:
 *     summary: Upload a safety evidence media chunk (video/audio)
 *     tags: [Safety Session]
 *     security:
 *       - bearerAuth: []
 */
router.post('/session/:id/media-chunk', upload.single('media'), uploadMediaChunk);

export default router;
