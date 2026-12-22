import { z } from 'zod';

export const analyzeLocationSchema = z.object({
  body: z.object({
    latitude: z.number({ required_error: 'Latitude is required' })
      .min(-90)
      .max(90),
    longitude: z.number({ required_error: 'Longitude is required' })
      .min(-180)
      .max(180),
  }),
});

export const analyzeRouteSchema = z.object({
  body: z.object({
    coordinates: z.array(
      z.tuple([z.number(), z.number()])
    )
    .min(2, 'Route must have at least 2 points (start and end)')
    .max(500, 'Route is too complex (max 500 points)'),
  }),
});
