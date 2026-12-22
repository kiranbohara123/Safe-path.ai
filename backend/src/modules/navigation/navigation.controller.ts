/**
 * Navigation Controller — Phase 3A update
 *
 * Loads the authenticated user's SafetyProfile (if available) and passes it to
 * getDirections to influence route ordering.
 *
 * Profile load failure is non-fatal: if the profile cannot be retrieved the
 * navigation request proceeds with default Phase 2 behaviour.
 */

import { Request, Response, NextFunction } from 'express';
import { getDirections } from './navigation.service';
import { logger } from '../../core/logger';
import { SafetyProfile } from '../safety-profile/safety-profile.model';
import { SafetyProfileInput } from '../safety-intelligence/intelligence.service';

export const getSafeRoute = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sourceLat, sourceLng, destLat, destLng, nightSafetyEnabled, travelMode } = req.body;

    logger.info(`Requesting safe route from [${sourceLat}, ${sourceLng}] to [${destLat}, ${destLng}] (Mode: ${travelMode || 'default'})`);

    // ── Phase 3A: Load user's SafetyProfile for route personalisation ────
    // Profile retrieval is best-effort. Failure falls back to Phase 2 defaults.
    // We never block navigation on a profile service error.
    let profile: SafetyProfileInput | undefined;
    let fullProfile: any | undefined;
    try {
      if (req.user?.id) {
        const doc = await SafetyProfile.findOne({ userId: req.user.id });
        if (doc) {
          fullProfile = doc;
          profile = {
            routeSafetyLevel: doc.routeSafetyLevel,
            lightingPreference: doc.lightingPreference,
            avoidIsolatedRoads: doc.avoidIsolatedRoads,
            nightRouting: doc.nightRouting,
          };
        }
      }
    } catch (profileErr) {
      // Non-fatal: log and continue with default behaviour
      logger.warn('Failed to load SafetyProfile for navigation request — using defaults', profileErr);
    }

    const routes = await getDirections(sourceLat, sourceLng, destLat, destLng, profile, nightSafetyEnabled, travelMode, req.user?.id);

    res.status(200).json({
      status: 'success',
      data: {
        routes,
        // Surface profile influence metadata so clients can display it correctly
        profileApplied: !!profile,
        profileSafetyLevel: profile?.routeSafetyLevel ?? null,
      },
    });
  } catch (error) {
    next(error);
  }
};

import { SimulationService } from './simulation.service';
const simulationService = new SimulationService();

export const simulateRoute = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
    const result = await simulationService.simulate(req.body, ipAddress);
    
    res.status(200).json({
      status: 'success',
      data: result
    });
  } catch (error: any) {
    if (error.message === 'RATE_LIMIT_EXCEEDED') {
      res.status(429).json({ status: 'error', message: 'Rate limit exceeded for simulation endpoint' });
      return;
    }
    next(error);
  }
};

export const applySimulation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { simulationId, fingerprint, baselineRouteId } = req.body;
    
    // Check authorization logic if any
    // For Phase 3C, we pass the user's ID if authenticated, but service handles validation
    const userId = req.user?.id;

    const result = await simulationService.applySimulation(simulationId, fingerprint, baselineRouteId, userId);

    res.status(200).json({
      status: 'success',
      message: 'Simulation applied successfully',
      data: result
    });
  } catch (error: any) {
    if (error.message === 'STALE_SIMULATION' || error.message === 'NOT_FOUND') {
      res.status(400).json({ status: 'error', message: error.message });
      return;
    }
    next(error);
  }
};

export const updateProgress = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await simulationService.calculateProgress(req.body);
    res.status(200).json({
      status: 'success',
      data: result
    });
  } catch (error) {
    next(error);
  }
};
