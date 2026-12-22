import { z } from 'zod';

export const startTripSchema = z.object({
  body: z.object({
    originAddress: z.string({ required_error: 'Origin address is required' }),
    originCoordinates: z.array(z.number(), { required_error: 'Origin coordinates are required' }).length(2),
    destAddress: z.string({ required_error: 'Destination address is required' }),
    destCoordinates: z.array(z.number(), { required_error: 'Destination coordinates are required' }).length(2),
    distance: z.string({ required_error: 'Distance is required' }),
    duration: z.string({ required_error: 'Duration is required' }),
    safetyScore: z.number({ required_error: 'Safety score is required' }).min(0).max(100),
    transportMode: z.enum(['walk', 'car', 'scooter', 'transit']).optional(),
    guardianNotified: z.boolean().optional(),
    routeCoordinates: z.array(z.array(z.number())).optional(),
  }),
});

export const updateTripStatusSchema = z.object({
  params: z.object({
    id: z.string({ required_error: 'Trip ID is required' }),
  }),
});

export const getTripsQuerySchema = z.object({
  query: z.object({
    status: z.enum(['completed', 'ongoing', 'cancelled']).optional(),
    page: z.string().optional().transform(val => (val ? parseInt(val) : 1)),
    limit: z.string().optional().transform(val => (val ? parseInt(val) : 20)),
  }),
});
