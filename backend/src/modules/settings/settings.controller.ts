import { Request, Response, NextFunction } from 'express';
import { UserSettings } from './settings.model';

export const getMySettings = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let settings = await UserSettings.findOne({ user: req.user?.id });

    // Auto-create default settings if not found
    if (!settings) {
      settings = await UserSettings.create({ user: req.user?.id });
    }

    res.status(200).json({
      status: 'success',
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};

export const updateMySettings = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await UserSettings.findOneAndUpdate(
      { user: req.user?.id },
      req.body,
      { new: true, runValidators: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.status(200).json({
      status: 'success',
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};
