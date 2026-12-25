import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '../../api/axios';

const savedPincode = localStorage.getItem('flashfit_pincode') || '';

export const checkPincodeAndFetchStores = createAsyncThunk(
  'location/checkPincodeAndFetchStores',
  async (pincode, { rejectWithValue }) => {
    try {
      const cleanPin = String(pincode).trim();
      const { data } = await api.get(`/stores/nearby?pincode=${cleanPin}`);
      localStorage.setItem('flashfit_pincode', data.location.pincode);
      return data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || 'Unable to verify pincode'
      );
    }
  }
);

const locationSlice = createSlice({
  name: 'location',
  initialState: {
    pincode: savedPincode,
    location: null,
    stores: [],
    loading: false,
    error: null,
  },
  reducers: {
    clearLocationError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(checkPincodeAndFetchStores.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(checkPincodeAndFetchStores.fulfilled, (state, action) => {
        state.loading = false;
        state.pincode = action.payload.location.pincode;
        state.location = action.payload.location;
        state.stores = action.payload.stores;
      })
      .addCase(checkPincodeAndFetchStores.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.stores = [];
      });
  },
});

export const { clearLocationError } = locationSlice.actions;
export default locationSlice.reducer;
