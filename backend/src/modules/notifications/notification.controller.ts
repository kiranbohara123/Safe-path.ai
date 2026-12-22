import { Request, Response, NextFunction } from 'express';
import { Notification } from './notification.model';

export const getMyNotifications = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page = 1, limit = 30 } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find({ user: req.user?.id })
        .sort('-createdAt')
        .skip(skip)
        .limit(parseInt(limit as string)),
      Notification.countDocuments({ user: req.user?.id }),
      Notification.countDocuments({ user: req.user?.id, read: false }),
    ]);

    res.status(200).json({
      status: 'success',
      results: notifications.length,
      total,
      unreadCount,
      data: { notifications },
    });
  } catch (error) {
    next(error);
  }
};

export const markAsRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user?.id },
      { read: true }
    );

    res.status(200).json({ status: 'success' });
  } catch (error) {
    next(error);
  }
};

export const markAllRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.updateMany(
      { user: req.user?.id, read: false },
      { read: true }
    );

    res.status(200).json({ status: 'success', message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};

export const clearAllNotifications = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.deleteMany({ user: req.user?.id });

    res.status(204).json({ status: 'success', data: null });
  } catch (error) {
    next(error);
  }
};
