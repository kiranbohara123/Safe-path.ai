import { z } from 'zod';

export const updateSettingsSchema = z.object({
  body: z.object({
    darkMode: z.boolean().optional(),
    notifications: z.object({
      push: z.boolean().optional(),
      email: z.boolean().optional(),
      sosAlerts: z.boolean().optional(),
      communityAlerts: z.boolean().optional(),
    }).optional(),
    privacy: z.object({
      shareLocation: z.boolean().optional(),
      anonymousReporting: z.boolean().optional(),
      showProfilePublicly: z.boolean().optional(),
    }).optional(),
    defaultTransport: z.enum(['walk', 'car', 'scooter', 'transit']).optional(),
    language: z.string().optional(),
  }),
});
