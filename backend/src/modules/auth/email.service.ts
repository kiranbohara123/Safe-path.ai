import nodemailer from 'nodemailer';
import { env } from '../../config/env';

// Create a transporter using ethereal email for testing
// In production, configure SMTP (e.g., SendGrid, Mailgun, AWS SES)
export class EmailService {
  private static transporter: nodemailer.Transporter | null = null;

  private static async getTransporter() {
    if (this.transporter) return this.transporter;

    if (env.NODE_ENV === 'production') {
      // Setup production transporter
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT),
        secure: false, // true for 465, false for other ports
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      // Setup dev/test transporter with Ethereal Email (mock)
      const testAccount = await nodemailer.createTestAccount();
      this.transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    }

    return this.transporter;
  }

  static async sendEmail(options: { to: string; subject: string; text: string; html?: string }) {
    try {
      const transporter = await this.getTransporter();
      
      const mailOptions = {
        from: '"SafePath AI" <noreply@safepath.ai>',
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      };

      const info = await transporter.sendMail(mailOptions);
      
      if (env.NODE_ENV !== 'test') {
        console.log('Message sent: %s', info.messageId);
        
        if (env.NODE_ENV !== 'production') {
          console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
        }
      }
    } catch (error) {
      if (env.NODE_ENV !== 'test') {
        console.error('Error sending email:', error);
      }
    }
  }

  static async sendPasswordReset(email: string, token: string) {
    const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${token}`;
    const message = `You requested a password reset. Please click on the link below to set a new password:\n\n${resetUrl}\n\nIf you didn't request this, please ignore this email.`;
    
    await this.sendEmail({
      to: email,
      subject: 'SafePath AI - Password Reset Request',
      text: message,
    });
  }

  static async sendVerificationEmail(email: string, token: string) {
    const verifyUrl = `${env.FRONTEND_URL}/verify-email?token=${token}`;
    const message = `Welcome to SafePath AI! Please click on the link below to verify your email address:\n\n${verifyUrl}`;
    
    await this.sendEmail({
      to: email,
      subject: 'SafePath AI - Email Verification',
      text: message,
    });
  }

  static async sendOTP(email: string, otp: string) {
    const message = `Your SafePath AI One-Time Password (OTP) is: ${otp}\n\nThis code will expire in 5 minutes.`;
    
    await this.sendEmail({
      to: email,
      subject: 'SafePath AI - Verification Code',
      text: message,
    });
  }
}
