/**
 * Wraps async route handlers so any thrown/rejected error is forwarded
 * to Express's centralized errorHandler instead of crashing Node.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default asyncHandler;
