import { Router } from 'express';
import mongoose, { Schema } from 'mongoose';
import { randomBytes, createHash } from 'node:crypto';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { examRideIdentity } from '../rides/exam-ride-pair';
import { protect } from '../../middlewares/auth.middleware';

// Exam evidence is durable in Atlas, expires after 24 hours, and never dispatches alerts.
const schema = new Schema({
  user: { type: Schema.Types.ObjectId, required: true, index: true },
  shareHash: { type: String, required: true, unique: true, select: false },
  status: { type: String, enum: ['armed', 'active', 'ended'], default: 'armed' },
  location: { latitude: Number, longitude: Number, accuracy: Number, timestamp: Date },
  media: { type: Buffer, select: false },
  mimeType: String,
  mediaBytes: Number,
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });
export const VoiceAlert = mongoose.model('VoiceAlert', schema);
const router = Router();
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) => cb(null, ['video/webm', 'video/mp4'].includes(file.mimetype.split(';')[0])) });
const publicData = (doc: any) => ({ id: doc.id, status: doc.status, location: doc.location,
  mediaBytes: doc.mediaBytes || 0, createdAt: doc.createdAt, expiresAt: doc.expiresAt, simulated: true });
const ownerFilter = (req: any) => ({ _id: mongoose.isValidObjectId(req.params.id) ? req.params.id : null, user: req.user.id, expiresAt: { $gt: new Date() } });

// The private link grants access to this one recording and location until expiry/revocation.
router.use('/view', rateLimit({windowMs:60_000,limit:30,standardHeaders:true,legacyHeaders:false}));
router.get('/view', async (req, res, next) => {
  try {
    const token = req.header('X-SafePath-Share');
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return res.sendStatus(404);
    const doc = await VoiceAlert.findOne({ shareHash: hash(token), expiresAt: { $gt: new Date() } });
    if (!doc) return res.sendStatus(404);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ data: publicData(doc) });
  } catch (error) { next(error); }
});
router.get('/view/media', async (req, res, next) => {
  try {
    const token = req.header('X-SafePath-Share');
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return res.sendStatus(404);
    const doc = await VoiceAlert.findOne({ shareHash: hash(token), expiresAt: { $gt: new Date() } }).select('+media');
    if (!doc?.media) return res.sendStatus(404);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', 'attachment; filename="safepath-recording.' + (doc.mimeType === 'video/mp4' ? 'mp4' : 'webm') + '"');
    return res.type(doc.mimeType || 'video/webm').send(doc.media);
  } catch (error) { next(error); }
});
router.use(protect);
// Exam evidence is enabled only for explicitly authorized, expiring demo accounts.
router.post('/', (req,res,next) => {
  if (!examRideIdentity(req.user?.id)) return res.status(403).json({message:'Authorized exam account required.'});
  next();
}, rateLimit({ windowMs: 60 * 60 * 1000, limit: 6, keyGenerator: req => req.user!.id, standardHeaders: true, legacyHeaders: false }), async (req, res, next) => {
  try {
    if (req.body.consent !== true) return res.status(400).json({ message: 'Recording and location sharing consent required' });
    const token = randomBytes(32).toString('hex');
    const doc = await VoiceAlert.create({ user: req.user!.id, shareHash: hash(token), expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) });
    return res.status(201).json({ data: { ...publicData(doc), shareToken: token } });
  } catch (error) { next(error); }
});
router.patch('/:id/activate', async (req,res,next) => {
  try { const doc=await VoiceAlert.findOneAndUpdate({...ownerFilter(req),status:'armed'},{status:'active'}); return res.sendStatus(doc?204:404); } catch(error) { next(error); }
});
router.put('/:id/location', async (req, res, next) => {
  try {
    const { latitude, longitude, accuracy, timestamp } = req.body;
    const time = new Date(timestamp).getTime();
    if (![latitude, longitude, accuracy].every(v => typeof v === 'number' && Number.isFinite(v)) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy < 0 || !Number.isFinite(time) || Math.abs(Date.now() - time) > 60_000) return res.status(400).json({ message: 'Fresh GPS fix required' });
    const doc = await VoiceAlert.findOneAndUpdate({ ...ownerFilter(req), status: 'active' }, { location: {latitude,longitude,accuracy,timestamp: new Date(time)} });
    return res.sendStatus(doc ? 204 : 404);
  } catch (error) { next(error); }
});
// Authorize before accepting any upload into memory.
router.put('/:id/media', async (req, res, next) => {
  try { if (!await VoiceAlert.exists({...ownerFilter(req),status:{$in:['active','ended']}})) return res.sendStatus(404); next(); } catch (error) { next(error); }
}, upload.single('media'), async (req, res, next) => {
  try {
    if (!req.file?.size) return res.status(400).json({ message: 'WebM or MP4 recording required (maximum 8 MB)' });
    const bytes = req.file.buffer;
    const mimeType = req.file.mimetype.split(';')[0];
    const valid = mimeType === 'video/webm' ? bytes.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])) : bytes.subarray(4,8).toString() === 'ftyp';
    if (!valid) return res.status(400).json({ message: 'Invalid recording format' });
    const doc = await VoiceAlert.findOneAndUpdate({ ...ownerFilter(req), status:{$in:['active','ended']}, mediaBytes: { $exists: false } }, { media: bytes, mimeType, mediaBytes: bytes.length });
    return res.sendStatus(doc ? 204 : 409);
  } catch (error) { next(error); }
});
router.patch('/:id/end', async (req, res, next) => {
  try { const doc = await VoiceAlert.findOneAndUpdate(ownerFilter(req), {status: 'ended'}); return res.sendStatus(doc ? 204 : 404); } catch(error) { next(error); }
});
router.delete('/:id', async (req, res, next) => {
  try { const doc = await VoiceAlert.findOneAndDelete(ownerFilter(req)); return res.sendStatus(doc ? 204 : 404); } catch(error) { next(error); }
});
export default router;
