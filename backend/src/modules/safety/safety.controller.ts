import { Request, Response, NextFunction } from 'express';
import { RuleBasedSafetyPredictor } from './safety.engine';
import { SafetyIntelligenceService } from '../safety-intelligence/intelligence.service';

const safetyPredictor = new RuleBasedSafetyPredictor();

export const analyzeLocation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { latitude, longitude } = req.body;

    const analysis = await safetyPredictor.analyzeLocation(latitude, longitude, {
      userId: req.user?.id
    });

    res.status(200).json({
      status: 'success',
      data: {
        analysis
      }
    });
  } catch (error) {
    next(error);
  }
};

export const analyzeRoute = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { coordinates } = req.body;

    // Use Phase 2 Safety Intelligence Engine instead of legacy RuleBasedSafetyPredictor
    const analysis = await SafetyIntelligenceService.evaluateRoute(coordinates);

    res.status(200).json({
      status: 'success',
      data: {
        analysis
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Route payload too large')) {
      return res.status(400).json({ status: 'error', message: error.message });
    }
    next(error);
  }
};
