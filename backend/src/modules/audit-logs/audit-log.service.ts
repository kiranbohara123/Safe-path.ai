import { AuditLog } from './audit-log.model';

export class AuditLogService {
  /**
   * Log an action to the database
   */
  static async logAction(data: {
    userId?: string;
    action: string;
    resource: string;
    details?: any;
    ipAddress?: string;
    userAgent?: string;
  }) {
    try {
      await AuditLog.create(data);
    } catch (error) {
      console.error('Failed to log audit action:', error);
    }
  }

  /**
   * Get audit logs with pagination
   */
  static async getLogs(page: number = 1, limit: number = 20, filters: any = {}) {
    const skip = (page - 1) * limit;
    const logs = await AuditLog.find(filters)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'firstName lastName email');
      
    const total = await AuditLog.countDocuments(filters);

    return {
      logs,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  }
}
