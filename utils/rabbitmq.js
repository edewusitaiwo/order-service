import amqp from 'amqplib';

let channel;

export const EXCHANGE_NAME = 'ecommerce_events';

export const connectRabbitMQ = async () => {
  try {
    const connection = await amqp.connect(process.env.RABBITMQ_URL);

    channel = await connection.createChannel();

    await channel.assertExchange(EXCHANGE_NAME, 'topic', {
      durable: true,
    });

    console.log('RabbitMQ connected');
  } catch (error) {
    console.log('RabbitMQ connection failed', error.message);
  }
};

export const getChannel = () => channel;
