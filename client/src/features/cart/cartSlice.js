import { createSlice } from '@reduxjs/toolkit';

const loadSavedCart = () => {
  try {
    const raw = localStorage.getItem('flashfit_cart');
    return raw ? JSON.parse(raw) : { storeId: null, storeName: '', items: [] };
  } catch {
    return { storeId: null, storeName: '', items: [] };
  }
};

const saveCart = (state) => {
  localStorage.setItem(
    'flashfit_cart',
    JSON.stringify({
      storeId: state.storeId,
      storeName: state.storeName,
      items: state.items,
    })
  );
};

const initial = loadSavedCart();

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    storeId: initial.storeId,
    storeName: initial.storeName,
    items: initial.items || [],
    drawerOpen: false,
  },
  reducers: {
    setDrawerOpen: (state, action) => {
      state.drawerOpen = action.payload;
    },
    addToCart: (state, action) => {
      const { storeId, storeName, item } = action.payload;
      if (state.storeId && state.storeId !== storeId) {
        return; // UI handles store-switch confirmation
      }
      state.storeId = storeId;
      state.storeName = storeName;

      const existing = state.items.find(
        (i) =>
          i.productId === item.productId &&
          i.size === item.size &&
          i.color === item.color
      );

      if (existing) {
        existing.quantity = Math.min(item.maxStock, existing.quantity + item.quantity);
      } else {
        state.items.push(item);
      }
      state.drawerOpen = true;
      saveCart(state);
    },
    replaceCartAndAdd: (state, action) => {
      const { storeId, storeName, item } = action.payload;
      state.storeId = storeId;
      state.storeName = storeName;
      state.items = [item];
      state.drawerOpen = true;
      saveCart(state);
    },
    updateQuantity: (state, action) => {
      const { productId, size, color, delta } = action.payload;
      const idx = state.items.findIndex(
        (i) => i.productId === productId && i.size === size && i.color === color
      );
      if (idx === -1) return;

      const nextQty = state.items[idx].quantity + delta;
      if (nextQty <= 0) {
        state.items.splice(idx, 1);
      } else {
        state.items[idx].quantity = Math.min(state.items[idx].maxStock, nextQty);
      }

      if (state.items.length === 0) {
        state.storeId = null;
        state.storeName = '';
      }
      saveCart(state);
    },
    clearCart: (state) => {
      state.storeId = null;
      state.storeName = '';
      state.items = [];
      saveCart(state);
    },
  },
});

export const {
  setDrawerOpen,
  addToCart,
  replaceCartAndAdd,
  updateQuantity,
  clearCart,
} = cartSlice.actions;

export default cartSlice.reducer;
