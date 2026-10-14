import { getAllReviews } from '../helpers/reviewsService.js';
import Order from '../model.js';
import catchAsync from '../utils/catchAsync.js';
import axios from 'axios';

export const getDashBoardStats = catchAsync(async (req, res, next) => {
  const now = new Date();

  // -----------------------------------------
  // DATE RANGES
  // -----------------------------------------

  const currentYearStart = new Date(now.getFullYear(), 0, 1);

  const previousYearStart = new Date(now.getFullYear() - 1, 0, 1);

  const previousYearSameDate = new Date(
    now.getFullYear() - 1,
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );

  // -----------------------------------------
  // ORDER STATS
  // -----------------------------------------

  const [stats] = await Order.aggregate([
    {
      $group: {
        _id: null,

        // All orders
        totalOrders: {
          $sum: 1,
        },

        // Paid revenue
        totalRevenue: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalPrice', 0],
          },
        },

        // Items from paid orders
        totalItemsSold: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalQuantity', 0],
          },
        },

        // Number of paid orders
        paidOrders: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0],
          },
        },

        // -----------------------------------
        // ORDER STATUS
        // -----------------------------------

        pendingOrders: {
          $sum: {
            $cond: [{ $eq: ['$orderStatus', 'pending'] }, 1, 0],
          },
        },

        confirmedOrders: {
          $sum: {
            $cond: [{ $eq: ['$orderStatus', 'confirmed'] }, 1, 0],
          },
        },

        processingOrders: {
          $sum: {
            $cond: [{ $eq: ['$orderStatus', 'processing'] }, 1, 0],
          },
        },

        shippedOrders: {
          $sum: {
            $cond: [{ $eq: ['$orderStatus', 'shipped'] }, 1, 0],
          },
        },

        deliveredOrders: {
          $sum: {
            $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0],
          },
        },

        cancelledOrders: {
          $sum: {
            $cond: [{ $eq: ['$orderStatus', 'cancelled'] }, 1, 0],
          },
        },

        failedOrders: {
          $sum: {
            $cond: [{ $eq: ['$orderStatus', 'failed'] }, 1, 0],
          },
        },
      },
    },
  ]);

  // -----------------------------------------
  // THIS YEAR'S PAID REVENUE
  // -----------------------------------------

  const [currentRevenue] = await Order.aggregate([
    {
      $match: {
        createdAt: {
          $gte: currentYearStart,
          $lte: now,
        },
        paymentStatus: 'paid',
      },
    },

    {
      $group: {
        _id: null,

        revenue: {
          $sum: '$totalPrice',
        },

        orders: {
          $sum: 1,
        },

        itemsSold: {
          $sum: '$totalQuantity',
        },
      },
    },
  ]);

  // -----------------------------------------
  // LAST YEAR'S PAID REVENUE
  // SAME PERIOD
  // -----------------------------------------

  const [previousRevenue] = await Order.aggregate([
    {
      $match: {
        createdAt: {
          $gte: previousYearStart,
          $lte: previousYearSameDate,
        },
        paymentStatus: 'paid',
      },
    },

    {
      $group: {
        _id: null,

        revenue: {
          $sum: '$totalPrice',
        },

        orders: {
          $sum: 1,
        },

        itemsSold: {
          $sum: '$totalQuantity',
        },
      },
    },
  ]);

  // -----------------------------------------
  // REVENUE GROWTH
  // -----------------------------------------

  const thisYearRevenue = currentRevenue?.revenue || 0;

  const lastYearRevenue = previousRevenue?.revenue || 0;

  let revenueGrowth = 0;

  if (lastYearRevenue > 0) {
    revenueGrowth =
      ((thisYearRevenue - lastYearRevenue) / lastYearRevenue) * 100;
  }

  // -----------------------------------------
  // AVERAGE ORDER VALUE
  // -----------------------------------------

  const paidOrders = stats?.paidOrders || 0;

  const totalRevenue = stats?.totalRevenue || 0;

  const averageOrderValue = paidOrders > 0 ? totalRevenue / paidOrders : 0;

  // -----------------------------------------
  // RESPONSE
  // -----------------------------------------

  res.status(200).json({
    status: 'success',

    data: {
      stats: {
        ...(stats || {}),

        paidOrders,

        totalRevenue,

        totalItemsSold: stats?.totalItemsSold || 0,

        averageOrderValue: Number(averageOrderValue.toFixed(2)),

        revenueGrowth: Number(revenueGrowth.toFixed(1)),

        currentYearRevenue: thisYearRevenue,

        previousYearRevenue: lastYearRevenue,
      },
    },
  });
});

export const getMonthlySales = catchAsync(async (req, res, next) => {
  const currentYear = new Date().getFullYear();

  const monthlyOrders = await Order.aggregate([
    {
      $match: {
        paymentStatus: 'paid',
        createdAt: {
          $gte: new Date(Date.UTC(currentYear, 0, 1)),
          $lt: new Date(Date.UTC(currentYear + 1, 0, 1)),
        },
      },
    },

    {
      $group: {
        _id: {
          $month: '$createdAt',
        },

        orders: {
          $sum: 1,
        },
        sales: { $sum: '$totalPrice' },
      },
    },

    {
      $sort: {
        _id: 1,
      },
    },
  ]);

  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  const formattedOrders = months.map((month, index) => {
    const found = monthlyOrders.find((item) => item._id === index + 1);

    return {
      month,
      orders: found?.orders || 0,
      sales: found?.sales || 0,
    };
  });

  res.status(200).json({
    status: 'success',

    data: {
      monthlyOrders: formattedOrders,
    },
  });
});

export const getTopSellingProducts = catchAsync(async (req, res, next) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50);

  const topSellingProducts = await Order.aggregate([
    {
      $match: {
        paymentStatus: 'paid',
        orderStatus: {
          $nin: ['cancelled', 'failed'],
        },
      },
    },
    {
      $unwind: '$items',
    },
    {
      $group: {
        _id: '$items.product',
        quantitySold: {
          $sum: '$items.quantity',
        },
        totalAmountSold: {
          $sum: '$items.totalPrice',
        },
      },
    },
    {
      $sort: { quantitySold: -1 },
    },
    { $limit: limit },
  ]);

  if (!topSellingProducts.length) {
    return res.status(200).json({
      status: 'success',
      results: 0,
      data: {
        topSellingProducts: [],
      },
    });
  }

  const reviews = (await getAllReviews()) || [];

  const productsWithNamesAndReviews = await Promise.all(
    topSellingProducts.map(async (item) => {
      const productId = item._id ? item._id.toString() : '';

      const productReviews = reviews.filter(
        (review) =>
          review && review.product && review.product.toString() === productId,
      );

      const ratingsQuantity = productReviews.length;
      const averageRating =
        ratingsQuantity > 0
          ? productReviews.reduce((sum, review) => sum + review.rating, 0) /
            ratingsQuantity
          : 0;

      try {
        const response = await axios.get(
          `${process.env.PRODUCT_SERVICE_URL}/api/v1/products/${item._id}`,
        );

        const product = response.data.data.product;

        return {
          _id: item._id,
          images: product.images || [],
          name: product.name || 'Unknown Product',
          quantitySold: item.quantitySold,
          totalAmountSold: item.totalAmountSold,
          reviews: productReviews,
          ratingsQuantity,
          averageRating: Number(averageRating.toFixed(1)),
        };
      } catch (error) {
        console.error(
          `Failed to fetch details for product ${item._id}, returning fallback object:`,
          error.message,
        );

        return {
          _id: item._id,
          images: [],
          name: 'Product Details Unavailable',
          quantitySold: item.quantitySold,
          totalAmountSold: item.totalAmountSold,
          reviews: productReviews,
          ratingsQuantity,
          averageRating: Number(averageRating.toFixed(1)),
        };
      }
    }),
  );

  res.status(200).json({
    status: 'success',
    results: productsWithNamesAndReviews.length,
    data: {
      topSellingProducts: productsWithNamesAndReviews,
    },
  });
});
