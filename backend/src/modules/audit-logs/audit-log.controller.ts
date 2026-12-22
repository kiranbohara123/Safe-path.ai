import { Request, Response, NextFunction } from 'express';
import { AuditLogService } from './audit-log.service';
import { StatusCodes } from 'http-status-codes';

export const getAuditLogs = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    
    // Admins can filter by userId, action, or resource
    const filters: any = {};
    if (req.query.userId) filters.userId = req.query.userId;
    if (req.query.action) filters.action = req.query.action;
    if (req.query.resource) filters.resource = req.query.resource;

    const result = await AuditLogService.getLogs(page, limit, filters);

    res.status(StatusCodes.OK).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
