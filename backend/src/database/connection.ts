import mongoose from 'mongoose';
import { env } from '../config/env';
import { logger } from '../core/logger';

export const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.MONGODB_URI);
    logger.info(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error('Error connecting to MongoDB, running without DB', error);
    // process.exit(1);
  }
};
