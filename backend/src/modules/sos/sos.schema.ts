import { z } from 'zod';

export const triggerSosSchema = z.object({
  body: z.object({
    latitude: z.number({ required_error: 'Latitude is required' })
      .min(-90)
      .max(90),
    longitude: z.number({ required_error: 'Longitude is required' })
      .min(-180)
      .max(180),
    batteryLevel: z.number().min(0).max(100).optional(),
  }),
});

export const addTimelineEventSchema = z.object({
  body: z.object({
    event: z.string({ required_error: 'Event title is required' }),
    description: z.string().optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  }),
});

export const resolveSosSchema = z.object({
  params: z.object({
    id: z.string({ required_error: 'SOS ID is required' }),
  }),
});
