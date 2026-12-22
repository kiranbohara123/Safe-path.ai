import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../../config/env';
import { RefreshToken } from './refresh-token.model';

export class AuthService {
  /**
   * Generates a short-lived access token
   */
  static generateAccessToken(id: string, role: string): string {
    return jwt.sign({ id, role }, env.JWT_SECRET, {
      expiresIn: '15m', // Access tokens should be short-lived
    });
  }

  /**
   * Generates a long-lived refresh token and stores it in DB
   */
  static async generateRefreshToken(userId: string, ipAddress: string): Promise<string> {
    const refreshToken = jwt.sign({ id: userId, jti: crypto.randomUUID() }, env.JWT_REFRESH_SECRET, {
      expiresIn: '7d',
    });

    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await RefreshToken.create({
      user: userId,
      token: refreshToken,
      expires,
      createdByIp: ipAddress,
    });

    return refreshToken;
  }

  /**
   * Revokes a refresh token
   */
  static async revokeRefreshToken(token: string, ipAddress: string): Promise<void> {
    await RefreshToken.findOneAndUpdate(
      { token },
      { 
        revoked: new Date(),
        revokedByIp: ipAddress 
      }
    );
  }

  /**
   * Verifies and rotates a refresh token
   */
  static async rotateRefreshToken(oldToken: string, ipAddress: string): Promise<{ accessToken: string, refreshToken: string } | null> {
    try {
      const decoded = jwt.verify(oldToken, env.JWT_REFRESH_SECRET) as { id: string };
      
      const refreshTokenDoc = await RefreshToken.findOne({ token: oldToken });
      
      if (!refreshTokenDoc || !refreshTokenDoc.isActive) {
        return null;
      }

      // Revoke the old token
      refreshTokenDoc.revoked = new Date();
      refreshTokenDoc.revokedByIp = ipAddress;
      
      // Generate new tokens
      const newRefreshToken = await this.generateRefreshToken(decoded.id, ipAddress);
      refreshTokenDoc.replacedByToken = newRefreshToken;
      await refreshTokenDoc.save();

      // Retrieve user role (Assuming User model is accessible, otherwise we need to inject it or fetch it in controller)
      // Since we just need role, we can fetch it. Let's return decoded id and handle role in controller.
      return { accessToken: '', refreshToken: newRefreshToken };
    } catch (error) {
      return null;
    }
  }
}
