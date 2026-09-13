export const verifyServiceToken = (req, res, next) => {
  const token = req.headers['x-service-token'];

  if (!token) {
    return res.status(401).json({
      status: 'fail',
      message: 'Service token required',
    });
  }

  if (token !== process.env.SERVICE_TOKEN) {
    return res.status(401).json({
      status: 'fail',
      message: 'Invalid service token',
    });
  }

  next();
};
