import { initializeApp, cert, App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import fs from 'fs';
import path from 'path';
import { logger } from '../../core/logger';

interface FcmPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

// Initialize Firebase Admin if the service account file exists
const serviceAccountPath = path.resolve(process.cwd(), 'firebase-service-account.json');
let firebaseApp: App | undefined;

if (fs.existsSync(serviceAccountPath)) {
  try {
    const serviceAccount = require(serviceAccountPath);
    firebaseApp = initializeApp({
      credential: cert(serviceAccount),
    });
    logger.info('Firebase Admin initialized successfully.');
  } catch (error) {
    logger.error('Failed to initialize Firebase Admin:', error);
  }
} else {
  logger.warn('firebase-service-account.json not found. Push notifications will be mocked.');
}

export class FirebaseService {
  /**
   * Sends a push notification via Firebase Cloud Messaging.
   * If credentials are not present, it mocks the behavior.
   */
  static async sendPushNotification(fcmToken: string, payload: FcmPayload): Promise<void> {
    try {
      if (!firebaseApp) {
        logger.info(`[MOCK FCM] Sending push notification to ${fcmToken}`);
        logger.info(`[MOCK FCM] Payload: ${JSON.stringify(payload)}`);
        return;
      }

      await getMessaging(firebaseApp).send({
        token: fcmToken,
        notification: { title: payload.title, body: payload.body },
        data: payload.data,
      });
      logger.info(`Successfully sent FCM notification to ${fcmToken}`);
    } catch (error) {
      logger.error('Error sending FCM push notification', error);
      // We do not throw because a failed notification should not crash the primary flow (like SOS)
    }
  }

  /**
   * Broadcasts a notification to multiple tokens.
   */
  static async broadcastPushNotification(fcmTokens: string[], payload: FcmPayload): Promise<void> {
    try {
      if (fcmTokens.length === 0) return;

      if (!firebaseApp) {
        logger.info(`[MOCK FCM] Broadcasting to ${fcmTokens.length} tokens.`);
        logger.info(`[MOCK FCM] Payload: ${JSON.stringify(payload)}`);
        return;
      }

      const response = await getMessaging(firebaseApp).sendEachForMulticast({
        tokens: fcmTokens,
        notification: { title: payload.title, body: payload.body },
        data: payload.data,
      });

      logger.info(`Successfully broadcast FCM notifications. Success: ${response.successCount}, Failures: ${response.failureCount}`);
    } catch (error) {
      logger.error('Error broadcasting FCM push notifications', error);
    }
  }
}
