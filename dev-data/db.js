import mongoose from 'mongoose';
import dns from 'dns';
import dotenv from 'dotenv';

dns.setServers(['8.8.8.8', '8.8.4.4']);

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.DATABASE_URL);

    console.log('MongoDB Connected successfully');
  } catch (error) {
    console.log('Database connection failed');
    process.exit(1);
  }
};

export default connectDB;
