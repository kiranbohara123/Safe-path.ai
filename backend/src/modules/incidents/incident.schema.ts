import { z } from 'zod';
import { IncidentType } from './incident.model';

export const reportIncidentSchema = z.object({
  body: z.object({
    type: z.nativeEnum(IncidentType, { required_error: 'Valid incident type is required' }),
    description: z.string({ required_error: 'Description is required' }).min(10).max(1000),
    longitude: z.number({ required_error: 'Longitude is required' }).min(-180).max(180),
    latitude: z.number({ required_error: 'Latitude is required' }).min(-90).max(90),
    address: z.string().max(255).optional(),
    mediaUrls: z.array(z.string().url().max(2048)).max(5).optional(),
  }),
});

export const addCommentSchema = z.object({
  body: z.object({
    text: z.string({ required_error: 'Comment text is required' }).min(1).max(500),
  }),
});

export const moderateIncidentSchema = z.object({
  body: z.object({
    status: z.enum(['active', 'under_review', 'removed'], { required_error: 'Valid status is required' }),
  }),
});

export const verifyIncidentSchema = z.object({
  body: z.object({
    isVerified: z.boolean({ required_error: 'isVerified boolean is required' }),
  }),
});
