import { EXCHANGE_NAME, getChannel } from '../utils/rabbitmq.js';

export const publishOrderEvent = (routingKey, order, user) => {
  const channel = getChannel();

  if (!channel) {
    throw new Error('Rabbit channel has not been initialized');
  }

  channel.publish(
    EXCHANGE_NAME,
    routingKey,
    Buffer.from(
      JSON.stringify({
        user: user._id,
        name: user.name,
        email: user.email,
        order: {
          userId: order.user,
          order: order,
        },
      }),
    ),
  );
};
