import { z } from 'zod';

export const addGuardianSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    relationship: z.string().min(2).max(50),
    phone: z.string().min(7).max(20),
    email: z.string().email().optional(),
  }),
});

export const updateGuardianSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    relationship: z.string().min(2).max(50).optional(),
    phone: z.string().min(7).max(20).optional(),
    email: z.string().email().optional(),
    isTracking: z.boolean().optional(),
  }),
});
