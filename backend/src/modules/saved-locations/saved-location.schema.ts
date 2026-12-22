import { z } from 'zod';
import { SavedLocationType } from './saved-location.model';

export const saveLocationSchema = z.object({
  body: z.object({
    name: z.string({ required_error: 'Name is required' }),
    type: z.nativeEnum(SavedLocationType).optional(),
    address: z.string({ required_error: 'Address is required' }),
    longitude: z.number({ required_error: 'Longitude is required' }).min(-180).max(180),
    latitude: z.number({ required_error: 'Latitude is required' }).min(-90).max(90),
  }),
});
