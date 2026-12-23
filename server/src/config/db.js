import mongoose from 'mongoose';
import { env } from './env.js';

let dbConnected = false;

export function isDbConnected() {
  return dbConnected && mongoose.connection.readyState === 1;
}

export async function connectDatabase() {
  if (!env.hasMongo()) {
    console.warn('[db] MONGO_URI is not set. Add it to server/.env to enable persistence.');
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    dbConnected = true;
    console.log(`[db] MongoDB connected: ${mongoose.connection.host}`);
    return true;
  } catch (err) {
    dbConnected = false;
    console.error(`[db] MongoDB connection failed: ${err.message}`);
    return false;
  }
}

