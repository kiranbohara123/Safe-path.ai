import { z } from 'zod';

export const simulateRequestSchema = z.object({
  body: z.object({
    sourceLat: z.number().min(-90).max(90),
    sourceLng: z.number().min(-180).max(180),
    destLat: z.number().min(-90).max(90),
    destLng: z.number().min(-180).max(180),
    scenario: z.object({
      departureTime: z.string().datetime().optional().refine((val) => {
        if (!val) return true;
        const date = new Date(val);
        const now = new Date();
        const maxFuture = new Date(now.getTime() + 48 * 60 * 60 * 1000); // 48h
        return date <= maxFuture;
      }, { message: 'Departure time cannot be more than 48 hours in the future' }),
      travelMode: z.enum(['walking', 'driving', 'cycling', 'transit']).optional(),
      routePreference: z.enum(['standard', 'balanced', 'maximum_safety']).optional(),
      destLat: z.number().min(-90).max(90).optional(),
      destLng: z.number().min(-180).max(180).optional(),
      safeHavenId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
      profileOverrides: z.object({
        lightingPreference: z.enum(['require_well_lit', 'neutral']).optional(),
        avoidIsolatedRoads: z.boolean().optional(),
        nightRouting: z.enum(['prefer_well_lit', 'prefer_main_roads']).optional(),
      }).optional(),
      nightSafetyEnabled: z.boolean().optional(),
      avoidSegments: z.array(z.string()).optional(),
    })
  })
});

export type SimulateRequestType = z.infer<typeof simulateRequestSchema>['body'];
