import Product from '../models/Product.js';
import Store from '../models/Store.js';
import { calculateDistanceKm } from './distance.js';
import { lookupNcrPincode } from './ncrPincodes.js';
import { reserveOrderStock } from './stockHelper.js';

/**
 * Validates cart items & delivery address, computes server-side prices,
 * verifies store approval & delivery range, and atomically reserves stock.
 * Shared between COD checkout and Razorpay order creation.
 */
export const prepareAndReserveOrder = async ({ items, deliveryAddress }) => {
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('Cart is empty');
    err.statusCode = 400;
    throw err;
  }

  if (
    !deliveryAddress?.fullName?.trim() ||
    !deliveryAddress?.phone?.trim() ||
    !deliveryAddress?.street?.trim() ||
    !deliveryAddress?.pincode
  ) {
    const err = new Error('Full name, phone, street address, and NCR pincode are required');
    err.statusCode = 400;
    throw err;
  }

  const pinInfo = lookupNcrPincode(deliveryAddress.pincode);
  if (!pinInfo.valid) {
    const err = new Error(pinInfo.message);
    err.statusCode = 400;
    throw err;
  }

  const productIds = [...new Set(items.map((i) => i.productId))];
  const dbProducts = await Product.find({ _id: { $in: productIds }, isActive: true }).lean();
  const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

  let storeId = null;
  const normalizedItems = [];
  let subtotal = 0;

  for (const item of items) {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      const err = new Error('Quantity must be at least 1');
      err.statusCode = 400;
      throw err;
    }

    const dbProd = productMap.get(String(item.productId));
    if (!dbProd) {
      const err = new Error('One or more products are no longer available');
      err.statusCode = 404;
      throw err;
    }

    const prodStoreId = dbProd.store.toString();
    if (!storeId) {
      storeId = prodStoreId;
    } else if (storeId !== prodStoreId) {
      const err = new Error('One order can only contain items from a single store');
      err.statusCode = 400;
      throw err;
    }

    const cleanSize = String(item.size || '').trim().toUpperCase();
    const variant = dbProd.variants.find(
      (v) =>
        v.size === cleanSize &&
        v.color.toLowerCase() === String(item.color || '').trim().toLowerCase()
    );

    if (!variant) {
      const err = new Error(`Selected variant not found for ${dbProd.title}`);
      err.statusCode = 400;
      throw err;
    }

    subtotal += dbProd.price * qty;
    normalizedItems.push({
      product: dbProd._id,
      title: dbProd.title,
      price: dbProd.price,
      image: dbProd.images?.[0] || '',
      size: variant.size,
      color: variant.color,
      quantity: qty,
    });
  }

  const store = await Store.findById(storeId);
  if (!store || store.status !== 'APPROVED') {
    const err = new Error('This store is currently unavailable');
    err.statusCode = 400;
    throw err;
  }

  const distanceKm = calculateDistanceKm(
    pinInfo.lat,
    pinInfo.lng,
    store.location.lat,
    store.location.lng
  );
  if (distanceKm > store.deliveryRadiusKm) {
    const err = new Error(`Store does not deliver to pincode ${pinInfo.pincode}`);
    err.statusCode = 400;
    throw err;
  }

  await reserveOrderStock(normalizedItems);

  const deliveryFee = subtotal >= 999 ? 0 : 40;
  const totalAmount = subtotal + deliveryFee;

  return {
    store,
    normalizedItems,
    formattedAddress: {
      fullName: deliveryAddress.fullName.trim(),
      phone: deliveryAddress.phone.trim(),
      street: deliveryAddress.street.trim(),
      area: pinInfo.area,
      city: pinInfo.city,
      pincode: pinInfo.pincode,
    },
    subtotal,
    deliveryFee,
    totalAmount,
  };
};
