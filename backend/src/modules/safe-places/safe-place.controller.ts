import { Request, Response, NextFunction } from 'express';
import { SafePlace } from './safe-place.model';
import { NotFoundError } from '../../core/errors/AppError';

export const getNearbySafePlaces = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { lng, lat, distance = 5000, type } = req.query;

    if (!lng || !lat) {
      return res.status(400).json({ status: 'error', message: 'Please provide lng and lat query params' });
    }

    const filter: any = {
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng as string), parseFloat(lat as string)],
          },
          $maxDistance: parseInt(distance as string),
        },
      },
    };

    if (type && type !== 'all') {
      filter.type = type;
    }

    const places = await SafePlace.findVerified(filter);

    res.status(200).json({
      status: 'success',
      results: places.length,
      data: { places },
    });
  } catch (error) {
    next(error);
  }
};

export const addSafePlace = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, type, address, longitude, latitude, phone, isOpen24Hours, features } = req.body;

    const place = await SafePlace.create({
      name,
      type,
      address,
      location: {
        type: 'Point',
        coordinates: [longitude, latitude],
      },
      phone,
      isOpen24Hours,
      features,
      addedBy: req.user?.id,
    });

    res.status(201).json({
      status: 'success',
      data: { place },
    });
  } catch (error) {
    next(error);
  }
};

export const getSafePlaceById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const place = await SafePlace.findById(req.params.id);
    if (!place || !place.isVerified) {
      throw new NotFoundError('Safe place not found or not verified');
    }

    res.status(200).json({
      status: 'success',
      data: { place },
    });
  } catch (error) {
    next(error);
  }
};
