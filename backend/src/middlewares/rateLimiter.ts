import rateLimit from 'express-rate-limit';
import { StatusCodes } from 'http-status-codes';

// Global rate limiter (e.g. 100 requests per 15 minutes)
export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  // Guardian status polling has its own narrower per-minute limiter.
  skip: req => /^\/v1\/voice-alerts\/view(?:\/media)?$/.test(req.path),
  max: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes)
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes',
  },
  statusCode: StatusCodes.TOO_MANY_REQUESTS,
});

// Stricter rate limiter for sensitive routes like auth (e.g. 5 requests per 15 minutes)
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 10, 
  standardHeaders: true, 
  legacyHeaders: false, 
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again after 15 minutes',
  },
  statusCode: StatusCodes.TOO_MANY_REQUESTS,
});
