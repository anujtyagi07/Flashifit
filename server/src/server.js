import 'dotenv/config';
import http from 'node:http';
import app from './app.js';
import connectDB from './config/db.js';
import { initSocket } from './socket.js';

const PORT = process.env.PORT || 5001;

// Connect to MongoDB first, then start HTTP + Socket.io server
connectDB().then(() => {
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(PORT, () => {
    console.log(
      `Flash Fit server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
    );
  });
});
