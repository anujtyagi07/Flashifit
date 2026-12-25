import { configureStore } from '@reduxjs/toolkit';
import authReducer from './auth/authSlice';
import locationReducer from './location/locationSlice';
import cartReducer from './cart/cartSlice';

/**
 * Central Redux store.
 */
export const store = configureStore({
  reducer: {
    auth: authReducer,
    location: locationReducer,
    cart: cartReducer,
  },
});
