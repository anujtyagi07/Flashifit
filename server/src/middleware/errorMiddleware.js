/**
 * Catch-all middleware for requests that don't match any route.
 * Creates a 404 Error and passes it to errorHandler.
 */
export const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Centralized Express error handler.
 * Ensures every error response has a consistent JSON shape.
 */
export const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || 'Internal Server Error';

  // Convert malformed MongoDB ObjectIds into a clean 400 Bad Request
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 400;
    message = 'Invalid ID format';
  }

  // Convert Mongoose schema validation errors into 400
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  }

  res.status(statusCode).json({
    message,
    // Only expose stack traces in development to avoid leaking internals
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
