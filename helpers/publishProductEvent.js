import { EXCHANGE_NAME, getChannel } from '../utils/rabbitmq.js';

export const publishProductStockEvent = (routingKey, product, adminId) => {
  const channel = getChannel();

  if (!channel) {
    throw new Error('Rabbit channel has not been initialized');
  }

  const payload = {
    productId: product._id,
    productName: product.name,
    stock: product.stock,
    userId: adminId,
  };

  channel.publish(
    EXCHANGE_NAME,
    routingKey,
    Buffer.from(JSON.stringify(payload)),
  );
};
