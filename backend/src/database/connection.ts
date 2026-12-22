import mongoose from 'mongoose';
import { env } from '../config/env';
import { logger } from '../core/logger';

export const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.MONGODB_URI, env.NODE_ENV === 'production'
      ? { dbName: 'safepath_exam', maxPoolSize: 8, serverSelectionTimeoutMS: 15000 }
      : {});
    logger.info(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    if (env.NODE_ENV === 'production') throw new Error('MongoDB connection failed. Check Atlas credentials and network access.');
    logger.error('Error connecting to MongoDB, running without DB', error);
    // process.exit(1);
  }
};
