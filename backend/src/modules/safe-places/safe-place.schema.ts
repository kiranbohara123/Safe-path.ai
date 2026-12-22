import { z } from 'zod';
import { SafePlaceType } from './safe-place.model';

export const addSafePlaceSchema = z.object({
  body: z.object({
    name: z.string({ required_error: 'Name is required' }),
    type: z.nativeEnum(SafePlaceType, { required_error: 'Invalid safe place type' }),
    address: z.string({ required_error: 'Address is required' }),
    longitude: z.number({ required_error: 'Longitude is required' }).min(-180).max(180),
    latitude: z.number({ required_error: 'Latitude is required' }).min(-90).max(90),
    phone: z.string().optional(),
    isOpen24Hours: z.boolean().optional(),
    features: z.array(z.string()).optional(),
  }),
});

export const getNearbySafePlacesQuerySchema = z.object({
  query: z.object({
    lng: z.string({ required_error: 'Longitude is required' }),
    lat: z.string({ required_error: 'Latitude is required' }),
    distance: z.string().optional(),
    type: z.string().optional(),
  }),
});
