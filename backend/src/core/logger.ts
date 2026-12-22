import winston from 'winston';
import { env } from '../config/env';

const formats = [
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.printf((info) => `${info.timestamp} ${info.level}: ${info.message}`),
];

if (env.NODE_ENV !== 'production') {
  formats.unshift(winston.format.colorize({ all: true }));
}

export const logger = winston.createLogger({
  level: env.NODE_ENV === 'development' ? 'debug' : 'warn',
  levels: winston.config.npm.levels,
  format: winston.format.combine(...formats),
  transports: [
    new winston.transports.Console(),
    ...(env.NODE_ENV === 'production' ? [] : [new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
    }),
    new winston.transports.File({ filename: 'logs/all.log' })]),
  ],
});
