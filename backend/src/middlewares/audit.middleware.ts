import { Request, Response, NextFunction } from 'express';
import { AuditLogService } from '../modules/audit-logs/audit-log.service';

/**
 * Middleware to log specific actions to the AuditLog
 */
export const auditLog = (action: string, resource: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Capture the original response.json to log after successful request
    const originalJson = res.json;
    
    res.json = function (body) {
      // Assuming 2xx is success
      if (res.statusCode >= 200 && res.statusCode < 300) {
        // Run in background, don't await
        AuditLogService.logAction({
          userId: req.user?.id, // Assumes protect middleware has run
          action,
          resource,
          details: {
            method: req.method,
            path: req.originalUrl,
            params: req.params,
            query: req.query,
            body: req.body // Be careful with sensitive info (passwords etc)
          },
          ipAddress: req.ip || req.socket.remoteAddress,
          userAgent: req.headers['user-agent']
        }).catch(err => console.error('Audit Log Error:', err));
      }
      
      return originalJson.call(this, body);
    };

    next();
  };
};
