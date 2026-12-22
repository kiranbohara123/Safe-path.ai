import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { Guardian } from './guardian.model';
import { NotFoundError, BadRequestError } from '../../core/errors/AppError';

export const addGuardian = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, relationship, phone, email } = req.body;

    const existing = await Guardian.findOne({ user: req.user?.id, phone });
    if (existing) {
      throw new BadRequestError('Guardian with this phone number already exists');
    }

    const shareToken = crypto.randomBytes(32).toString('hex');

    const guardian = await Guardian.create({
      user: req.user?.id,
      name,
      relationship,
      phone,
      email,
      shareToken,
      avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`,
    });

    res.status(201).json({
      status: 'success',
      data: { guardian },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyGuardians = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const guardians = await Guardian.find({ user: req.user?.id }).sort('-createdAt');

    res.status(200).json({
      status: 'success',
      results: guardians.length,
      data: { guardians },
    });
  } catch (error) {
    next(error);
  }
};

export const updateGuardian = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const guardian = await Guardian.findOneAndUpdate(
      { _id: req.params.id, user: req.user?.id },
      req.body,
      { new: true, runValidators: true }
    );

    if (!guardian) {
      throw new NotFoundError('Guardian not found');
    }

    res.status(200).json({
      status: 'success',
      data: { guardian },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteGuardian = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const guardian = await Guardian.findOneAndDelete({ _id: req.params.id, user: req.user?.id });

    if (!guardian) {
      throw new NotFoundError('Guardian not found');
    }

    res.status(204).json({ status: 'success', data: null });
  } catch (error) {
    next(error);
  }
};

export const toggleTracking = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const guardian = await Guardian.findOne({ _id: req.params.id, user: req.user?.id });
    if (!guardian) {
      throw new NotFoundError('Guardian not found');
    }

    guardian.isTracking = !guardian.isTracking;
    await guardian.save();

    res.status(200).json({
      status: 'success',
      data: { guardian },
    });
  } catch (error) {
    next(error);
  }
};

export const getShareLink = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const guardian = await Guardian.findOne({ _id: req.params.id, user: req.user?.id });
    if (!guardian) {
      throw new NotFoundError('Guardian not found');
    }

    res.status(200).json({
      status: 'success',
      data: {
        shareLink: `${req.protocol}://${req.get('host')}/api/v1/guardians/track/${guardian.shareToken}`,
      },
    });
  } catch (error) {
    next(error);
  }
};
