import mongoose from 'mongoose';
import { env } from './env.js';

// Connect Mongoose to MongoDB before the server starts accepting requests
export async function connectDB(): Promise<void> {
  await mongoose.connect(env.mongoUri);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
}
