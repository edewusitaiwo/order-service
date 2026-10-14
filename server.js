import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import connectDB from './dev-data/db.js';
import { connectRabbitMQ } from './utils/rabbitmq.js';

const PORT = process.env.PORT || 3003;

const startServer = async () => {
  await connectDB();
  await connectRabbitMQ();

  app.listen(PORT, () => {
    console.log(`Order Service running on port ${PORT}`);
  });
};

startServer();
