import mongoose from 'mongoose';

/**
 * GET /api/health
 * Returns API and MongoDB connection status so both monitoring tools
 * and the frontend can verify the backend is reachable.
 */
export const getHealth = (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;

  res.status(200).json({
    status: 'ok',
    app: 'Flash Fit API',
    region: 'Delhi NCR',
    db: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
};
