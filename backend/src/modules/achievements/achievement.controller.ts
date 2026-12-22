import { Request, Response, NextFunction } from 'express';
import { Achievement } from './achievement.model';
import { UserAchievement } from './user-achievement.model';
import { NotFoundError, BadRequestError } from '../../core/errors/AppError';

export const getAllAchievements = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const achievements = await Achievement.find().sort('points');

    res.status(200).json({
      status: 'success',
      results: achievements.length,
      data: { achievements },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyAchievements = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userAchievements = await UserAchievement.find({ user: req.user?.id })
      .populate('achievement')
      .sort('-unlockedAt');

    res.status(200).json({
      status: 'success',
      results: userAchievements.length,
      data: { userAchievements },
    });
  } catch (error) {
    next(error);
  }
};

export const createAchievement = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const achievement = await Achievement.create(req.body);

    res.status(201).json({
      status: 'success',
      data: { achievement },
    });
  } catch (error) {
    next(error);
  }
};

// Typically called internally, but exposed for testing/demonstration
export const awardAchievement = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { achievementId } = req.body;

    const achievement = await Achievement.findById(achievementId);
    if (!achievement) throw new NotFoundError('Achievement not found');

    const existing = await UserAchievement.findOne({
      user: req.user?.id,
      achievement: achievementId,
    });

    if (existing) {
      throw new BadRequestError('Achievement already unlocked by this user');
    }

    const userAchievement = await UserAchievement.create({
      user: req.user?.id,
      achievement: achievementId,
    });

    res.status(201).json({
      status: 'success',
      message: 'Achievement unlocked!',
      data: { userAchievement },
    });
  } catch (error) {
    next(error);
  }
};
