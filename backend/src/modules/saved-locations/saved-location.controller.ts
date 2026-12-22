import { Request, Response, NextFunction } from 'express';
import { SavedLocation } from './saved-location.model';
import { NotFoundError } from '../../core/errors/AppError';

export const getSavedLocations = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const locations = await SavedLocation.find({ user: req.user?.id }).sort('-createdAt');

    res.status(200).json({
      status: 'success',
      results: locations.length,
      data: { locations },
    });
  } catch (error) {
    next(error);
  }
};

export const addSavedLocation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, type, address, longitude, latitude } = req.body;

    const location = await SavedLocation.create({
      user: req.user?.id,
      name,
      type,
      address,
      location: {
        type: 'Point',
        coordinates: [longitude, latitude],
      },
    });

    res.status(201).json({
      status: 'success',
      data: { location },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteSavedLocation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const location = await SavedLocation.findOneAndDelete({ _id: req.params.id, user: req.user?.id });

    if (!location) {
      throw new NotFoundError('Saved location not found');
    }

    res.status(204).json({
      status: 'success',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};
