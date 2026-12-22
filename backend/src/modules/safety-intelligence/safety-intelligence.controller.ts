import { Request, Response, NextFunction } from 'express';
import { SafetyIntelligenceService } from './intelligence.service';

export const evaluateRoute = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { coordinates } = req.body; // Expecting Array of [lng, lat]

    if (!coordinates || !Array.isArray(coordinates)) {
      return res.status(400).json({ status: 'error', message: 'Valid coordinates array is required' });
    }

    const evaluation = await SafetyIntelligenceService.evaluateRoute(coordinates);

    res.status(200).json({
      status: 'success',
      data: evaluation,
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Route payload too large')) {
      return res.status(400).json({ status: 'error', message: error.message });
    }
    next(error);
  }
};
