import express from 'express';

import { protect, restrictTo } from './middelware.js';

import {
  cancelOrder,
  confirmDelivery,
  confirmOrder,
  createOrder,
  getMyOrder,
  getOrder,
  getOrders,
  processOrder,
  shipOrder,
  updateOrderPayment,
} from './controller.js';

import {
  getDashBoardStats,
  getMonthlySales,
  getTopSellingProducts,
} from './stats/stats.js';
import { verifyServiceToken } from './serviceAuth.js';

const router = express.Router();

router.route('/').get(protect, getMyOrder);
router.route('/admin').get(protect, getOrders);

router.route('/checkout').post(protect, createOrder);

router.route('/admin/dashboard').get(protect, getDashBoardStats);

router.route('/admin/analytics/monthly-sales').get(protect, getMonthlySales);

router
  .route('/admin/analytics/top-selling-products')
  .get(protect, getTopSellingProducts);

router.route('/:id').get(protect, getOrder);

router
  .route('/:orderId/payment')
  .patch(protect, verifyServiceToken, updateOrderPayment);

router.route('/admin/:orderId/confirm').patch(protect, confirmOrder);

router.route('/admin/:orderId/processed').patch(protect, processOrder);

router.route('/admin/:orderId/ship').patch(protect, shipOrder);

router.route('/:orderId/confirm-delivery').patch(protect, confirmDelivery);

router
  .route('/:orderId/cancel')
  .patch(protect, restrictTo('customer'), cancelOrder);

export default router;
