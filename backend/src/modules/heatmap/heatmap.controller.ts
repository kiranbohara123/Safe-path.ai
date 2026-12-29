import { Request, Response, NextFunction } from 'express';
import { SafetyIntelligenceService } from '../safety-intelligence/intelligence.service';
import { IntelligenceErrorCode } from '../safety-intelligence/contracts/published-cell.contract';

/**
 * ═══════════════════════════════════════════════════════════════════════
 * Heatmap Controller — Phase 5B Privacy-Safe Implementation
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Returns privacy-safe published cells. NEVER exposes raw incident
 * coordinates, reporter IDs, or internal database fields.
 *
 * All intelligence is server-authoritative.
 * The frontend consumes this contract as-is — it does NOT compute safety.
 */
export const getHeatmapData = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { minLat, minLng, maxLat, maxLng } = req.query;

    if (!minLat || !minLng || !maxLat || !maxLng) {
      return res.status(400).json({
        status: 'error',
        error: {
          code: IntelligenceErrorCode.INVALID_VIEWPORT,
          message: 'Viewport bounds (minLat, minLng, maxLat, maxLng) are required',
        },
      });
    }

    const parseBound = (value: unknown) => typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
    const parsedMinLat = parseBound(minLat);
    const parsedMinLng = parseBound(minLng);
    const parsedMaxLat = parseBound(maxLat);
    const parsedMaxLng = parseBound(maxLng);

    // NaN check
    if ([parsedMinLat, parsedMinLng, parsedMaxLat, parsedMaxLng].some(v => !Number.isFinite(v))) {
      return res.status(400).json({
        status: 'error',
        error: {
          code: IntelligenceErrorCode.INVALID_VIEWPORT,
          message: 'Viewport bounds must be valid numbers',
        },
      });
    }

    const result = await SafetyIntelligenceService.getPublishedIntelligence(
      parsedMinLat,
      parsedMinLng,
      parsedMaxLat,
      parsedMaxLng
    );

    if (result.error) {
      return res.status(400).json(result);
    }

    res.status(200).json(result);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Viewport too large')) {
      return res.status(400).json({
        status: 'error',
        error: {
          code: IntelligenceErrorCode.VIEWPORT_TOO_LARGE,
          message: error.message,
        },
      });
    }
    next(error);
  }
};
