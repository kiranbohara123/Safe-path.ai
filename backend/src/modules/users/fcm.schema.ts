import { z } from 'zod';

export const registerFcmTokenSchema = z.object({
  body: z.object({
    fcmToken: z.string({
      required_error: 'FCM Token is required',
      invalid_type_error: 'FCM Token must be a string',
    }).min(1, 'FCM Token cannot be empty'),
  }),
});

export type RegisterFcmTokenInput = z.infer<typeof registerFcmTokenSchema>;
