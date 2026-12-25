import { io } from 'socket.io-client';

const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
const socketOrigin = apiBase.replace(/\/api\/?$/, '');

let socket = null;

/**
 * Returns a shared Socket.io client instance connected to the Flash Fit server.
 */
export const getSocket = () => {
  if (!socket) {
    socket = io(socketOrigin, { withCredentials: true });
  }
  return socket;
};
