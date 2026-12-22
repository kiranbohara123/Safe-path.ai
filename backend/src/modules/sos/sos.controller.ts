import { Request, Response, NextFunction } from 'express';
import { SosEvent } from './sos.model';
import { Guardian } from '../guardians/guardian.model';
import { User, IUser } from '../users/user.model';
import { NotFoundError } from '../../core/errors/AppError';
import { FirebaseService } from '../notifications/firebase.service';
import { SmsService } from './sms.service';
import { logger } from '../../core/logger';

export const triggerSos = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { latitude, longitude, batteryLevel } = req.body;
    const userId = req.user?.id;

    const sos = await SosEvent.create({
      user: userId,
      location: {
        type: 'Point',
        coordinates: [longitude, latitude],
      },
      batteryLevel,
      status: 'active',
      timeline: [
        {
          event: 'SOS Triggered',
          timestamp: new Date(),
          location: { type: 'Point', coordinates: [longitude, latitude] },
          description: 'User manually triggered SOS via API.',
        }
      ]
    });

    // Fire & Forget external notifications
    (async () => {
      try {
        const user = await User.findById(userId);
        if (!user) return;

        const userName = `${user.firstName} ${user.lastName}`;

        // 1. Send SMS to Emergency Contacts
        if (user.emergencyContacts && user.emergencyContacts.length > 0) {
          const message = `EMERGENCY: ${userName} has triggered an SOS! Last known location: https://maps.google.com/?q=${latitude},${longitude}`;
          for (const contact of user.emergencyContacts) {
            await SmsService.sendEmergencySms(contact.phone, message);
          }
        }

        // 2. Send Firebase Push Notifications to Guardians
        // We find registered Users who match the phone numbers of the emergency contacts
        const contactPhones = user.emergencyContacts.map(c => c.phone);
        
        // Also add Guardian phones if any
        const guardians = await Guardian.find({ user: userId });
        const guardianPhones = guardians.map(g => g.phone);
        
        const allPhones = [...new Set([...contactPhones, ...guardianPhones])];
        
        const registeredContacts = await User.find({ phoneNumber: { $in: allPhones } }).select('fcmTokens');
        const fcmTokens = registeredContacts.flatMap(u => u.fcmTokens || []);

        if (fcmTokens.length > 0) {
          await FirebaseService.broadcastPushNotification(fcmTokens, {
            title: `EMERGENCY: ${userName} Needs Help!`,
            body: `SOS Triggered! Tap to view live location.`,
          });
        }
      } catch (error) {
        logger.error('Error dispatching SOS notifications', error);
      }
    })();

    res.status(201).json({
      status: 'success',
      data: { sos },
    });
  } catch (error) {
    next(error);
  }
};

export const getActiveSos = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sosEvents = await SosEvent.find({ status: 'active' }).populate('user', 'firstName lastName phoneNumber');
    
    res.status(200).json({
      status: 'success',
      results: sosEvents.length,
      data: { sosEvents },
    });
  } catch (error) {
    next(error);
  }
};

export const resolveSos = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sos = await SosEvent.findOneAndUpdate(
      { _id: req.params.id, user: req.user?.id },
      { 
        status: 'resolved', 
        resolvedAt: new Date(),
        $push: {
          timeline: {
            event: 'SOS Resolved',
            timestamp: new Date(),
            description: 'User marked the SOS event as resolved.',
          }
        }
      },
      { new: true }
    );

    if (!sos) {
      throw new NotFoundError('Active SOS event not found or you are not authorized');
    }

    res.status(200).json({
      status: 'success',
      data: { sos },
    });
  } catch (error) {
    next(error);
  }
};

export const addTimelineEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { event, description, latitude, longitude } = req.body;

    const timelineEntry: any = {
      event,
      timestamp: new Date(),
      description,
    };

    if (latitude && longitude) {
      timelineEntry.location = {
        type: 'Point',
        coordinates: [longitude, latitude],
      };
    }

    const sos = await SosEvent.findOneAndUpdate(
      { _id: req.params.id, user: req.user?.id },
      { $push: { timeline: timelineEntry } },
      { new: true }
    );

    if (!sos) {
      throw new NotFoundError('SOS event not found or you are not authorized');
    }

    res.status(200).json({
      status: 'success',
      data: { sos },
    });
  } catch (error) {
    next(error);
  }
};
