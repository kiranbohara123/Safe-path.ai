import { Request, Response, NextFunction } from 'express';
import { Trip } from './trip.model';
import { NotFoundError } from '../../core/errors/AppError';

export const startTrip = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      originAddress,
      originCoordinates,
      destAddress,
      destCoordinates,
      distance,
      duration,
      safetyScore,
      transportMode,
      guardianNotified,
      routeCoordinates,
    } = req.body;

    const trip = await Trip.create({
      user: req.user?.id,
      origin: { address: originAddress, coordinates: originCoordinates },
      destination: { address: destAddress, coordinates: destCoordinates },
      distance,
      duration,
      safetyScore,
      transportMode,
      guardianNotified,
      routeCoordinates,
      status: 'ongoing',
    });

    res.status(201).json({
      status: 'success',
      data: { trip },
    });
  } catch (error) {
    next(error);
  }
};

export const completeTrip = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const trip = await Trip.findOneAndUpdate(
      { _id: req.params.id, user: req.user?.id, status: 'ongoing' },
      { status: 'completed', completedAt: new Date() },
      { new: true }
    );

    if (!trip) {
      throw new NotFoundError('Ongoing trip not found');
    }

    res.status(200).json({
      status: 'success',
      data: { trip },
    });
  } catch (error) {
    next(error);
  }
};

export const cancelTrip = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const trip = await Trip.findOneAndUpdate(
      { _id: req.params.id, user: req.user?.id, status: 'ongoing' },
      { status: 'cancelled' },
      { new: true }
    );

    if (!trip) {
      throw new NotFoundError('Ongoing trip not found');
    }

    res.status(200).json({
      status: 'success',
      data: { trip },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyTrips = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter: any = { user: req.user?.id };

    if (status) {
      filter.status = status;
    }

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const [trips, total] = await Promise.all([
      Trip.find(filter)
        .sort('-createdAt')
        .skip(skip)
        .limit(parseInt(limit as string)),
      Trip.countDocuments(filter),
    ]);

    res.status(200).json({
      status: 'success',
      results: trips.length,
      total,
      page: parseInt(page as string),
      totalPages: Math.ceil(total / parseInt(limit as string)),
      data: { trips },
    });
  } catch (error) {
    next(error);
  }
};

export const getTripById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const trip = await Trip.findOne({ _id: req.params.id, user: req.user?.id });
    if (!trip) {
      throw new NotFoundError('Trip not found');
    }

    res.status(200).json({
      status: 'success',
      data: { trip },
    });
  } catch (error) {
    next(error);
  }
};
