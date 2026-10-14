import axios from 'axios';

export const getProductReviews = async (productId) => {
  try {
    const { data } = await axios.get(
      `${process.env.REVIEW_SERVICE_URL}/api/v1/reviews/product/${productId}`,
    );

    return data.data;
  } catch (err) {
    return {
      reviews: [],
      ratingsQuantity: 0,
      averageRating: 0,
    };
  }
};

export const attachReviewsToProduct = (product, reviewMap) => {
  const reviewData = reviewMap[product._id.toString()] || {
    reviews: [],
    averageRating: 0,
    ratingsQuantity: 0,
  };

  return {
    ...product.toObject(),
    reviews: reviewData.reviews,
    averageRating: reviewData.averageRating,
    ratingsQuantity: reviewData.ratingsQuantity,
  };
};

export const getAllReviews = async (req) => {
  try {
    const { data } = await axios.get(
      `${process.env.REVIEW_SERVICE_URL}/api/v1/reviews`,
    );

    return data.data.reviews;
  } catch (err) {}
};

export const attachReviewsToProducts = (products, reviewMap) => {
  return products.map((product) => {
    const reviewData = reviewMap[product._id.toString()] || {
      reviews: [],
      averageRating: 0,
      ratingsQuantity: 0,
    };

    return {
      ...product.toObject(),
      reviews: reviewData.reviews,
      averageRating: reviewData.averageRating,
      ratingsQuantity: reviewData.ratingsQuantity,
    };
  });
};
