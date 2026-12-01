import mongoose from 'mongoose';

/**
 * Connect Mongoose to MongoDB using the provided connection URI.
 */
export async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB');
  }

  const connection = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${connection.connection.host}`);
  return connection;
}
