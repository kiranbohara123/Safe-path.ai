import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError, ForbiddenError } from '../core/errors/AppError';
import { User, IUser, Role } from '../modules/users/user.model';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

interface JwtPayload {
  id: string;
  role: string;
}

export const protect = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      throw new UnauthorizedError('You are not logged in! Please log in to get access.');
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    const currentUser = await User.findById(decoded.id);
    if (!currentUser) {
      throw new UnauthorizedError('The user belonging to this token does no longer exist.');
    }

    req.user = currentUser;
    next();
  } catch (_error) {
    next(new UnauthorizedError('Invalid token or session expired'));
  }
};

export const restrictTo = (...roles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role as Role)) {
      return next(new ForbiddenError('You do not have permission to perform this action'));
    }
    next();
  };
};
