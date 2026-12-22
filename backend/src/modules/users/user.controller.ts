import { updateProfileSchema } from './user.schema';
import { Request, Response, NextFunction } from 'express';
import { User } from './user.model';
import { NotFoundError } from '../../core/errors/AppError';

export const getProfile = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user?.id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    res.status(200).json({
      status: 'success',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { body: updates } = updateProfileSchema.parse({ body: req.body });

    const user = await User.findByIdAndUpdate(req.user?.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    res.status(200).json({
      status: 'success',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

export const addEmergencyContact = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user?.id);
    if (!user) throw new NotFoundError('User not found');

    const newContact = {
      name: req.body.name,
      phone: req.body.phone,
      relation: req.body.relation,
    };

    user.emergencyContacts.push(newContact);
    await user.save();

    res.status(201).json({
      status: 'success',
      data: { emergencyContacts: user.emergencyContacts },
    });
  } catch (error) {
    next(error);
  }
};

export const removeEmergencyContact = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user?.id);
    if (!user) throw new NotFoundError('User not found');

    user.emergencyContacts = user.emergencyContacts.filter(
      (c: any) => c._id.toString() !== req.params.contactId
    );
    await user.save();

    res.status(200).json({
      status: 'success',
      data: { emergencyContacts: user.emergencyContacts },
    });
  } catch (error) {
    next(error);
  }
};

export const uploadProfileImage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      return res.status(400).json({ status: 'error', message: 'No file provided' });
    }

    const user = await User.findByIdAndUpdate(
      req.user?.id,
      { avatarUrl: req.file.path },
      { new: true, runValidators: true }
    );

    if (!user) throw new NotFoundError('User not found');

    res.status(200).json({
      status: 'success',
      data: { avatarUrl: user.avatarUrl },
    });
  } catch (error) {
    next(error);
  }
};

export const getProfileHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // In a real app, this might query Trips, SOS, and Incidents collections
    // For now, we will return empty arrays if we don't have the models imported yet.
    // I will dynamically require the models if they exist.
    
    const trips: any[] = [];
    const sosAlerts: any[] = [];
    const incidents: any[] = [];

    res.status(200).json({
      status: 'success',
      data: {
        trips,
        sosAlerts,
        incidents,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const registerFcmToken = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { fcmToken } = req.body;
    const user = await User.findById(req.user?.id);
    
    if (!user) throw new NotFoundError('User not found');

    if (!user.fcmTokens) {
      user.fcmTokens = [];
    }

    if (!user.fcmTokens.includes(fcmToken)) {
      user.fcmTokens.push(fcmToken);
      await user.save();
    }

    res.status(200).json({
      status: 'success',
      message: 'FCM token registered successfully',
    });
  } catch (error) {
    next(error);
  }
};
