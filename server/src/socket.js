import { Server } from 'socket.io';

let io = null;

/**
 * Initializes Socket.io on the HTTP server.
 * Supports rooms for stores, individual orders, and available NCR riders.
 */
export const initSocket = (httpServer) => {
  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on('join:store', (storeId) => {
      if (storeId) socket.join(`store:${storeId}`);
    });

    socket.on('join:order', (orderId) => {
      if (orderId) socket.join(`order:${orderId}`);
    });

    socket.on('join:riders', () => {
      socket.join('riders:ncr');
    });
  });

  return io;
};

/**
 * Returns the active Socket.io instance, or null in unit tests.
 */
export const getIO = () => io;
