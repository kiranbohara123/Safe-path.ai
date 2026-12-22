import { Request, Response, NextFunction } from 'express';
import { User, Role } from '../users/user.model';
import { BadRequestError, UnauthorizedError, NotFoundError } from '../../core/errors/AppError';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { Otp } from './otp.model';
import crypto from 'crypto';
import { examRideIdentity } from '../rides/exam-ride-pair';

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { firstName, lastName, email, password, phoneNumber } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new BadRequestError('Email is already registered');
    }

    const user = await User.create({
      firstName,
      lastName,
      email,
      password,
      phoneNumber,
      role: Role.USER,
      emergencyContacts: [],
    });

    const verificationToken = user.createEmailVerificationToken();
    await user.save({ validateBeforeSave: false });

    // Send verification email in background
    EmailService.sendVerificationEmail(user.email, verificationToken).catch(err => console.error(err));

    const accessToken = AuthService.generateAccessToken(user.id, user.role);
    const refreshToken = await AuthService.generateRefreshToken(user.id, req.ip || req.socket.remoteAddress || 'unknown');

    res.status(201).json({
      status: 'success',
      accessToken,
      refreshToken,
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
          isDriver: user.isDriver || examRideIdentity(user.id)?.role === 'driver',
          isExamRideAccount: !!examRideIdentity(user.id),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      throw new UnauthorizedError('Incorrect email or password');
    }

    user.lastActiveAt = new Date();
    await user.save({ validateBeforeSave: false });

    const accessToken = AuthService.generateAccessToken(user.id, user.role);
    const refreshToken = await AuthService.generateRefreshToken(user.id, req.ip || req.socket.remoteAddress || 'unknown');

    res.status(200).json({
      status: 'success',
      accessToken,
      refreshToken,
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
          isDriver: user.isDriver || examRideIdentity(user.id)?.role === 'driver',
          isExamRideAccount: !!examRideIdentity(user.id),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const refreshToken = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token } = req.body;
    
    const result = await AuthService.rotateRefreshToken(token, req.ip || req.socket.remoteAddress || 'unknown');
    
    if (!result) {
      throw new UnauthorizedError('Invalid or expired refresh token. Please login again.');
    }

    // Decode to get user role
    const jwt = await import('jsonwebtoken');
    const decoded = jwt.default.decode(result.refreshToken) as { id: string };
    
    const user = await User.findById(decoded.id);
    if (!user) throw new UnauthorizedError('User not found');

    user.lastActiveAt = new Date();
    await user.save({ validateBeforeSave: false });

    const accessToken = AuthService.generateAccessToken(user.id, user.role);
    
    res.status(200).json({
      status: 'success',
      accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token } = req.body; // refresh token
    if (token) {
      await AuthService.revokeRefreshToken(token, req.ip || req.socket.remoteAddress || 'unknown');
    }
    res.status(200).json({ status: 'success', message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      throw new NotFoundError('There is no user with that email address.');
    }

    const resetToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });

    try {
      await EmailService.sendPasswordReset(user.email, resetToken);
      res.status(200).json({ status: 'success', message: 'Token sent to email!' });
    } catch (err) {
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });
      throw new BadRequestError('There was an error sending the email. Try again later!');
    }
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hashedToken = crypto.createHash('sha256').update(req.body.token).digest('hex');

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      throw new BadRequestError('Token is invalid or has expired');
    }

    user.password = req.body.newPassword;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    res.status(200).json({ status: 'success', message: 'Password has been reset' });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hashedToken = crypto.createHash('sha256').update(req.body.token).digest('hex');

    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpires: { $gt: Date.now() },
    });

    if (!user) {
      throw new BadRequestError('Token is invalid or has expired');
    }

    user.isVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });

    res.status(200).json({ status: 'success', message: 'Email has been verified' });
  } catch (error) {
    next(error);
  }
};

export const sendOTP = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) throw new NotFoundError('User not found');

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits

    // Delete existing OTPs for this email
    await Otp.deleteMany({ email });

    await Otp.create({ email, otp: otpCode });
    await EmailService.sendOTP(email, otpCode);

    res.status(200).json({ status: 'success', message: 'OTP sent to email' });
  } catch (error) {
    next(error);
  }
};

export const verifyOTP = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp } = req.body;
    
    const validOtp = await Otp.findOne({ email, otp });
    if (!validOtp) {
      throw new BadRequestError('Invalid or expired OTP');
    }

    // OTP is valid, delete it
    await Otp.deleteOne({ _id: validOtp._id });

    // Assuming verifying OTP verifies the user's email
    await User.findOneAndUpdate({ email }, { isVerified: true });

    res.status(200).json({ status: 'success', message: 'OTP verified successfully' });
  } catch (error) {
    next(error);
  }
};
