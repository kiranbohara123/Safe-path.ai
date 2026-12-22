import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().min(2).max(50).optional(),
    lastName: z.string().min(2).max(50).optional(),
    phoneNumber: z.string().optional(),
    avatarUrl: z.string().url().optional(),
    emergencyContacts: z
      .array(
        z.object({
          name: z.string(),
          phone: z.string(),
          relation: z.string(),
        })
      )
      .optional(),
  }),
});

export const addEmergencyContactSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    phone: z.string().min(5).max(20),
    relation: z.string().min(2).max(50),
  }),
});
