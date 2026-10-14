import Order from './model.js';
import catchAsync from './utils/catchAsync.js';
import AppError from './utils/appError.js';
import axios from 'axios';
import { publishOrderEvent } from './helpers/publishOrderEvent.js';

import APIFeatures from './utils/apiFeatures.js';

export const createOrder = catchAsync(async (req, res, next) => {
  const { shippingAddress } = req.body;

  if (!shippingAddress) {
    return next(new AppError('Shipping address is required', 400));
  }

  const token = req.headers.authorization;

  // 1. Fetch Cart
  const response = await axios.get(
    `${process.env.CART_SERVICE_URL}/api/v1/carts`,
    {
      headers: {
        Authorization: token,
      },
    },
  );

  const cart = response.data.data.cart;

  if (!cart || cart.items.length === 0) {
    return next(new AppError('Cannot create an order with an empty cart', 400));
  }

  // 2. Fetch User Details
  const userResponse = await axios.get(
    `${process.env.USER_SERVICE_URL}/api/v1/users/${req.user.id}`,
    {
      headers: {
        Authorization: token,
      },
    },
  );

  const user = userResponse.data.data.user;

  for (const item of cart.items) {
    try {
      await axios.patch(
        `${process.env.PRODUCT_SERVICE_URL}/api/v1/products/${item.product}/decrease-stock`,
        { quantity: item.quantity },
        {
          headers: {
            Authorization: token,
          },
        },
      );
    } catch (error) {
      const errorMessage =
        error.response?.data?.message ||
        `Failed to reduce stock for product: ${item.name}`;
      return next(new AppError(errorMessage, 400));
    }
  }

  // 4. Create Order
  const orderID = `OR-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const order = await Order.create({
    user: req.user.id,
    userName: user.name,
    userEmail: user.email,
    items: cart.items,
    totalQuantity: cart.totalQuantity,
    totalPrice: cart.totalPrice,
    shippingAddress,
    orderID: orderID,
  });

  // 5. Clear Cart after successful order
  await axios.delete(`${process.env.CART_SERVICE_URL}/api/v1/carts`, {
    headers: {
      Authorization: token,
    },
  });

  res.status(201).json({
    status: 'success',
    data: {
      order,
    },
  });
});

export const getMyOrder = catchAsync(async (req, res, next) => {
  const order = await Order.find({
    user: req.user.id,
  });

  if (!order) {
    return next(new AppError('Order not found', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

export const getOrders = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(
    Order.find({ paymentStatus: 'paid' }),
    req.query,
  )
    .filter()
    .search()
    .sort();

  const orders = await features.query;

  res.status(200).json({
    status: 'success',
    results: orders.length,
    data: {
      orders,
    },
  });
});

export const getOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    return next(new AppError('Order not found', 404));
  }

  if (req.user.role !== 'admin' && order.user.toString() !== req.user.id) {
    return next(new AppError('You are not authorized to view this order', 403));
  }

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

export const updateOrderPayment = catchAsync(async (req, res, next) => {
  const { paymentStatus, paymentId } = req.body;

  if (paymentStatus !== 'paid') {
    return next(new AppError('Invalid payment status', 400));
  }

  const order = await Order.findById(req.params.orderId);

  if (!order) {
    return next(new AppError('Order not found', 404));
  }

  if (order.paymentStatus === 'paid') {
    return next(new AppError('Order has already been paid for', 400));
  }

  order.paymentStatus = 'paid';
  order.status = 'processing';
  order.payment = paymentId;

  await order.save();

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

export const confirmOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.orderId);

  if (!order) {
    return next(new AppError('Order not found', 404));
  }

  if (order.paymentStatus !== 'paid') {
    return next(new AppError('Order cannot be confirmed before payment', 400));
  }

  if (order.orderStatus !== 'pending') {
    return next(new AppError('This order has already been processed', 400));
  }

  order.orderStatus = 'confirmed';

  const user = req.user;

  await order.save();

  publishOrderEvent('order.confirmed', order, user);

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

export const processOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.orderId);

  if (!order) {
    return next(new AppError('Order not found', 404));
  }

  if (order.orderStatus !== 'confirmed') {
    return next(new AppError('Only confirmed order can be processed', 400));
  }

  order.orderStatus = 'processing';

  const user = req.user;

  await order.save();

  publishOrderEvent('order.processing', order, user);

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

export const shipOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.orderId);

  if (!order) {
    return next(new AppError('Order not found', 404));
  }

  if (order.orderStatus !== 'processing') {
    return next(new AppError('Only processing order can be shipped', 400));
  }

  order.orderStatus = 'shipped';

  await order.save();

  const user = req.user;

  publishOrderEvent('order.shipped', order, user);

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

export const confirmDelivery = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.orderId);

  if (!order) {
    return next(new AppError('Order not found', 404));
  }
  if (order.orderStatus !== 'shipped') {
    return next(new AppError('Only shipped order', 404));
  }

  order.orderStatus = 'delivered';

  const user = req.user;

  publishOrderEvent('order.delivered', order, user);

  await order.save();

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

// In order-service controllers/orderController.js
export const cancelOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.orderId);

  if (!order) {
    return next(new AppError('Order not found', 404));
  }

  if (order.orderStatus === 'delivered') {
    return next(new AppError('This order cannot be cancelled', 400));
  }
  if (order.orderStatus === 'cancelled') {
    return next(new AppError('This order is already cancelled', 400));
  }

  // Optional check if you track payment status (e.g., order.isPaid === true)
  // If you only want stock returned for unpaid/active cancellations:
  if (order.paymentStatus === 'paid') {
    return next(new AppError('Paid order cannot be cancelled', 400));
  }

  const token = req.headers.authorization;

  // Restore stock for each item in the order
  for (const item of order.items) {
    try {
      await axios.patch(
        `${process.env.PRODUCT_SERVICE_URL}/api/v1/products/${item.product}/increase-stock`,
        { quantity: item.quantity },
        {
          headers: {
            Authorization: token,
          },
        },
      );
    } catch (error) {
      console.error(
        `Failed to restore stock for product ${item.product}:`,
        error.message,
      );
    }
  }

  order.orderStatus = 'cancelled';

  const user = req.user;

  publishOrderEvent('order.cancelled', order, user);

  await order.save();

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});
