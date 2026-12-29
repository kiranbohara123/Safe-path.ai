import { Request, Response, NextFunction } from 'express';
import { Incident, IncidentType } from './incident.model';
import { ObservationAdmissionService } from './admission/observation-admission.service';
import { invalidateCellsNear } from '../safety-intelligence/cell-invalidation';
import { logger } from '../../core/logger';

const invalidateIncidentCells = async (incident: {location?: {coordinates?: number[]}}) => {
  const point = incident.location?.coordinates;
  if (!Array.isArray(point) || point.length !== 2) return;
  try { await invalidateCellsNear(point[1], point[0]); }
  catch { logger.warn('Safety cell invalidation failed'); }
};

export const reportIncident = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { type, description, longitude, latitude, address, mediaUrls } = req.body;

    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ status: 'error', message: 'Unauthorized' });
    }

    const idempotencyKey = req.headers['idempotency-key'] as string;
    if (!idempotencyKey) {
      return res.status(400).json({ status: 'error', message: 'Idempotency-Key header is required.' });
    }

    const admissionResult = await ObservationAdmissionService.evaluateAdmission({
      reporterId: userId,
      type,
      longitude,
      latitude,
      description
    }, idempotencyKey);

    if (!admissionResult.isAdmitted) {
      if (admissionResult.isIdempotentReplay) {
        // Find the existing incident if it's a replay. Wait, since it's an idempotent replay, 
        // the client expects a 200/201 success response, but it has already been processed.
        // We can just return success without side effects.
        return res.status(200).json({
          status: 'success',
          message: 'Idempotent replay successful',
          data: { replayed: true }
        });
      }
      return res.status(admissionResult.rejectionCode || 429).json({
        status: 'error',
        message: admissionResult.rejectionReason
      });
    }

    const trustEval = admissionResult.trustEvaluation!;

    try {
      const incident = await Incident.create({
        reporter: userId,
        type,
        description,
        location: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        address,
        mediaUrls,
        confidenceScore: trustEval.trustScore,
        reliabilityFlags: trustEval.reliabilityFlags,
        moderationState: trustEval.moderationState,
        status: trustEval.moderationState === 'rejected' ? 'removed' : 'active',
        fingerprint: admissionResult.fingerprint
      });

      // Mark idempotency complete
      await ObservationAdmissionService.finalizeAdmission(userId, idempotencyKey, admissionResult.fingerprint!);
      if (incident.moderationState === 'approved' && incident.status === 'active') await invalidateIncidentCells(incident);

      // Strip server-internal fields before responding
      const safeIncident = {
        _id: incident._id,
        reporter: incident.reporter,
        type: incident.type,
        description: incident.description,
        location: incident.location,
        address: incident.address,
        mediaUrls: incident.mediaUrls,
        upvotedBy: incident.upvotedBy,
        downvotedBy: incident.downvotedBy,
        comments: incident.comments,
        isVerified: incident.isVerified,
        status: incident.status,
        createdAt: incident.createdAt,
        updatedAt: incident.updatedAt,
      };

      res.status(201).json({
        status: 'success',
        data: { incident: safeIncident },
      });
    } catch (saveError: any) {
      if (saveError.code === 11000) {
        // Atomic persistence boundary hit (Duplicate fingerprint)
        await ObservationAdmissionService.rollbackAdmission(userId, idempotencyKey);
        return res.status(409).json({ status: 'error', message: 'Observation already recorded.' });
      }

      // Rollback pending state so they can retry
      await ObservationAdmissionService.rollbackAdmission(userId, idempotencyKey);
      if (saveError.name === 'MongooseServerSelectionError' || saveError.name === 'MongoTimeoutError' || saveError.message?.includes('timeout') || saveError.message?.includes('ECONNREFUSED')) {
        return res.status(503).json({ status: 'error', message: 'System unavailable. Please try again later.' });
      }

      throw saveError;
    }
  } catch (error) {
    next(error);
  }
};

export const getNearbyIncidents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { lng, lat, distance = 5000 } = req.query; // distance in meters

    if (!lng || !lat) {
      return res.status(400).json({ status: 'error', message: 'Please provide lng and lat in query params' });
    }

    const incidents = await Incident.find({
      status: 'active',
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng as string), parseFloat(lat as string)],
          },
          $maxDistance: parseInt(distance as string),
        },
      },
    })
      .populate('reporter', 'firstName lastName avatarUrl')
      .populate('comments.user', 'firstName lastName avatarUrl')
      .lean();

    res.status(200).json({
      status: 'success',
      results: incidents.length,
      data: { incidents },
    });
  } catch (error) {
    next(error);
  }
};

export const getTrendingIncidents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Using aggregate to sort by length of upvotedBy array
    const incidents = await Incident.aggregate([
      { $match: { status: 'active', createdAt: { $gte: sevenDaysAgo } } },
      {
        $addFields: {
          upvoteCount: { $size: { $ifNull: ['$upvotedBy', []] } }
        }
      },
      { $sort: { upvoteCount: -1, createdAt: -1 } },
      { $limit: 20 },
      {
        $lookup: {
          from: 'users',
          localField: 'reporter',
          foreignField: '_id',
          as: 'reporter'
        }
      },
      { $unwind: '$reporter' },
      {
        $project: {
          'reporter.password': 0,
          'reporter.role': 0,
        }
      }
    ]);

    res.status(200).json({
      status: 'success',
      results: incidents.length,
      data: { incidents },
    });
  } catch (error) {
    next(error);
  }
};

export const toggleUpvote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id;
    const userId = req.user?.id;

    const incident = await Incident.findById(incidentId);
    if (!incident) {
      return res.status(404).json({ status: 'error', message: 'Incident not found' });
    }

    const upvoteIndex = incident.upvotedBy.indexOf(userId);
    const downvoteIndex = incident.downvotedBy.indexOf(userId);

    // If already upvoted, remove upvote (toggle)
    if (upvoteIndex !== -1) {
      incident.upvotedBy.splice(upvoteIndex, 1);
    } else {
      // Add upvote
      incident.upvotedBy.push(userId);
      // Remove downvote if it existed
      if (downvoteIndex !== -1) {
        incident.downvotedBy.splice(downvoteIndex, 1);
      }
    }

    await incident.save();

    res.status(200).json({ status: 'success', data: { incident } });
  } catch (error) {
    next(error);
  }
};

export const toggleDownvote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id;
    const userId = req.user?.id;

    const incident = await Incident.findById(incidentId);
    if (!incident) {
      return res.status(404).json({ status: 'error', message: 'Incident not found' });
    }

    const upvoteIndex = incident.upvotedBy.indexOf(userId);
    const downvoteIndex = incident.downvotedBy.indexOf(userId);

    // If already downvoted, remove downvote (toggle)
    if (downvoteIndex !== -1) {
      incident.downvotedBy.splice(downvoteIndex, 1);
    } else {
      // Add downvote
      incident.downvotedBy.push(userId);
      // Remove upvote if it existed
      if (upvoteIndex !== -1) {
        incident.upvotedBy.splice(upvoteIndex, 1);
      }
    }

    await incident.save();

    res.status(200).json({ status: 'success', data: { incident } });
  } catch (error) {
    next(error);
  }
};

export const addComment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id;
    const userId = req.user?.id;
    const { text } = req.body;

    const incident = await Incident.findByIdAndUpdate(
      incidentId,
      {
        $push: {
          comments: { user: userId, text, createdAt: new Date() }
        }
      },
      { new: true }
    ).populate('comments.user', 'firstName lastName avatarUrl');

    if (!incident) {
      return res.status(404).json({ status: 'error', message: 'Incident not found' });
    }

    res.status(201).json({ status: 'success', data: { incident } });
  } catch (error) {
    next(error);
  }
};

export const moderateIncident = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id;
    const { status } = req.body; // 'active' | 'under_review' | 'removed'

    const incident = await Incident.findByIdAndUpdate(
      incidentId,
      { status },
      { new: true }
    );

    if (!incident) {
      return res.status(404).json({ status: 'error', message: 'Incident not found' });
    }

    if (incident.moderationState === 'approved') await invalidateIncidentCells(incident);

    res.status(200).json({ status: 'success', data: { incident } });
  } catch (error) {
    next(error);
  }
};

export const verifyIncident = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentId = req.params.id;
    const { isVerified } = req.body;

    const incident = await Incident.findByIdAndUpdate(
      incidentId,
      { isVerified },
      { new: true }
    );

    if (!incident) {
      return res.status(404).json({ status: 'error', message: 'Incident not found' });
    }

    res.status(200).json({ status: 'success', data: { incident } });
  } catch (error) {
    next(error);
  }
};
