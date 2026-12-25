import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { protect, restrictTo } from '../../middlewares/auth.middleware';
import { Role } from '../users/user.model';
import { SafePlaceType } from './safe-place.model';
import { SafeHavenEnrollment } from './safe-haven-enrollment.model';

const router = Router();
const text = (max: number) => z.string().trim().min(2).max(max);
const application = z.object({
  name: text(120), type: z.nativeEnum(SafePlaceType), address: text(250),
  latitude: z.number().finite().min(-90).max(90), longitude: z.number().finite().min(-180).max(180),
  representativeRole: text(100), contactEmail: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  authorizedRepresentative: z.literal(true), consent: z.literal(true),
}).strict();
const review = z.object({
  decision: z.enum(['approved','rejected','revoked']),
  note: text(500),
  independentlyVerified: z.boolean().optional(),
}).strict().refine(v => v.decision !== 'approved' || v.independentlyVerified === true, 'Approval requires independent verification');
const idValid = (id: string) => /^[a-f0-9]{24}$/i.test(id);
const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
const handler = (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const publicFields = 'name type address latitude longitude representativeRole contactEmail status consentAt createdAt updatedAt reviewedAt reviewNote withdrawnAt';
const response = (doc: any) => ({
  id: String(doc._id), name: doc.name, type: doc.type, address: doc.address,
  latitude: doc.latitude, longitude: doc.longitude, representativeRole: doc.representativeRole,
  contactEmail: doc.contactEmail, status: doc.status, consentAt: doc.consentAt,
  createdAt: doc.createdAt, updatedAt: doc.updatedAt, reviewedAt: doc.reviewedAt,
  reviewNote: doc.reviewNote, withdrawnAt: doc.withdrawnAt,
  alertsEnabled: false,
});

router.use(protect);
router.use((_req,res,next) => { res.set('Cache-Control','no-store'); next(); });
router.get('/mine', handler(async (req,res) => {
  const docs = await SafeHavenEnrollment.find({ applicant: req.user!.id }).select(publicFields).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ data: { applications: docs.map(response), canReview: req.user!.role === Role.ADMIN } });
}));
router.post('/', handler(async (req,res) => {
  const parsed = application.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Check facility details, valid coordinates, official contact email, authorization and consent.' });
  const { authorizedRepresentative: _authorized, consent: _consent, ...fields } = parsed.data;
  const facilityKey = normalize(fields.name) + '|' + normalize(fields.address);
  if (await SafeHavenEnrollment.exists({ applicant: req.user!.id, facilityKey })) return res.status(409).json({ message: 'You already submitted this facility. Contact an administrator for corrections.' });
  if (await SafeHavenEnrollment.countDocuments({ applicant: req.user!.id }) >= 25) return res.status(409).json({ message: 'Application limit reached. Contact an administrator.' });
  try {
    const doc = await SafeHavenEnrollment.create({ ...fields, facilityKey, applicant: req.user!.id, consentAt: new Date() });
    return res.status(201).json({ data: response(doc) });
  } catch (error: any) {
    if (error?.code === 11000) return res.status(409).json({ message: 'This facility was already submitted.' });
    // Avoid logging private contact values from database errors.
    return res.status(500).json({ message: 'Could not save enrollment. Please retry.' });
  }
}));
router.patch('/:id/withdraw', handler(async (req,res) => {
  if (!idValid(req.params.id)) return res.status(404).json({ message: 'Application not found.' });
  const doc = await SafeHavenEnrollment.findOneAndUpdate(
    { _id: req.params.id, applicant: req.user!.id, status: { $in: ['pending','approved'] } },
    { $set: { status: 'withdrawn', withdrawnAt: new Date() } }, { new: true },
  ).select(publicFields);
  if (!doc) return res.status(404).json({ message: 'Application not found or no longer withdrawable.' });
  res.json({ data: response(doc) });
}));
router.get('/review', restrictTo(Role.ADMIN), handler(async (req,res) => {
  const page = z.coerce.number().int().min(1).max(1000).safeParse(req.query.page ?? 1);
  if (!page.success) return res.status(400).json({ message: 'Invalid page.' });
  const docs = await SafeHavenEnrollment.find({}).select(publicFields).sort({ createdAt: -1, _id: -1 }).skip((page.data-1)*25).limit(26).lean();
  res.json({ data: { applications: docs.slice(0,25).map(response), hasMore: docs.length > 25 } });
}));
router.patch('/:id/review', restrictTo(Role.ADMIN), handler(async (req,res) => {
  if (!idValid(req.params.id)) return res.status(404).json({ message: 'Application not found.' });
  const parsed = review.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a decision and note; approval requires independently verified facility and representative consent.' });
  const { decision, note } = parsed.data;
  const doc = await SafeHavenEnrollment.findOneAndUpdate(
    { _id: req.params.id, applicant: { $ne: req.user!.id }, status: decision === 'revoked' ? 'approved' : 'pending' },
    { $set: { status: decision, reviewedBy: req.user!.id, reviewedAt: new Date(), reviewNote: note } }, { new: true },
  ).select(publicFields);
  if (!doc) return res.status(409).json({ message: 'Application is unavailable, already reviewed, or belongs to you.' });
  res.json({ data: response(doc) });
}));
export default router;
