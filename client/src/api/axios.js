import axios from 'axios';

/**
 * Shared Axios instance for all API calls.
 * withCredentials: true ensures httpOnly JWT cookies are sent automatically
 * with every request to our Express backend.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001/api',
  withCredentials: true,
});

export default api;
