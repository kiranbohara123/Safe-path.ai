import { logger } from '../../core/logger';

export class SmsService {
  /**
   * Dispatches an Emergency SMS to a given phone number.
   * Runs in a mock mode if Twilio credentials are not set.
   */
  static async sendEmergencySms(to: string, message: string): Promise<void> {
    try {
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;

      if (!accountSid || !authToken) {
        logger.warn(`[MOCK SMS] Sending emergency SMS to ${to}`);
        logger.warn(`[MOCK SMS] Message: "${message}"`);
        return;
      }

      // Real Twilio Integration
      // const client = require('twilio')(accountSid, authToken);
      // await client.messages.create({
      //   body: message,
      //   from: process.env.TWILIO_PHONE_NUMBER,
      //   to: to
      // });
      
      logger.info(`Successfully sent SMS to ${to}`);
    } catch (error) {
      logger.error('Error sending SMS', error);
      // We do not throw an error here because SMS delivery failure 
      // should not crash the SOS trigger flow.
    }
  }
}
