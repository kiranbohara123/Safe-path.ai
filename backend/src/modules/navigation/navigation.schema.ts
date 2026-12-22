import { z } from 'zod';

export const routeRequestSchema = z.object({
  body: z.object({
    sourceLat: z.number({ required_error: 'Source latitude is required' }).min(-90).max(90),
    sourceLng: z.number({ required_error: 'Source longitude is required' }).min(-180).max(180),
    destLat: z.number({ required_error: 'Destination latitude is required' }).min(-90).max(90),
    destLng: z.number({ required_error: 'Destination longitude is required' }).min(-180).max(180),
    travelMode: z.enum(['walking', 'driving', 'cycling', 'transit']).optional(),
    nightSafetyEnabled: z.boolean().optional(),
  }),
});
