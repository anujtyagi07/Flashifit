import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Store from '../src/models/Store.js';
import Category from '../src/models/Category.js';
import Product from '../src/models/Product.js';
import Order from '../src/models/Order.js';
import { reserveOrderStock } from '../src/utils/stockHelper.js';
import { lookupNcrPincode } from '../src/utils/ncrPincodes.js';

let server;
let baseUrl;
const TEST_RZP_SECRET = 'test_rzp_secret_123456';

const setupPendingRazorpayOrder = async ({ stock = 5, qty = 2 }) => {
  const custRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Customer',
      email: 'cust@flashfit.in',
      password: 'password123',
      role: 'CUSTOMER',
    }),
  });
  const custCookie = custRes.headers.get('set-cookie').split(';')[0];
  const { user: customer } = await custRes.json();

  const storeOwner = await User.create({
    name: 'Store Owner',
    email: 'store@flashfit.in',
    password: 'password123',
    role: 'STORE',
  });
  const pin = lookupNcrPincode('110016');
  const store = await Store.create({
    owner: storeOwner._id,
    name: 'HKV Store',
    type: 'DARK_STORE',
    address: pin.area,
    pincode: pin.pincode,
    city: pin.city,
    location: { lat: pin.lat, lng: pin.lng },
    status: 'APPROVED',
  });
  const category = await Category.create({ name: 'Tees', slug: 'tees' });
  const product = await Product.create({
    store: store._id,
    category: category._id,
    title: 'Graphic Tee',
    price: 800,
    variants: [{ size: 'M', color: 'Black', stock }],
  });

  const items = [
    {
      product: product._id,
      title: product.title,
      price: product.price,
      size: 'M',
      color: 'Black',
      quantity: qty,
    },
  ];
  await reserveOrderStock(items);

  const order = await Order.create({
    customer: customer._id,
    store: store._id,
    items,
    deliveryAddress: {
      fullName: 'Customer',
      phone: '9876543210',
      street: 'HKV',
      area: 'Hauz Khas',
      city: 'New Delhi',
      pincode: '110016',
    },
    subtotal: 1600,
    deliveryFee: 0,
    totalAmount: 1600,
    paymentMethod: 'RAZORPAY',
    paymentStatus: 'PENDING',
    razorpayOrderId: 'order_test_123',
    status: 'PLACED',
  });

  return { custCookie, product, order };
};

describe('Phase 7 — Razorpay Verification & Stock Release', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    process.env.RAZORPAY_KEY_SECRET = TEST_RZP_SECRET;
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase7');

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Store.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Store.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('verifies valid Razorpay HMAC signature and marks order PAID', async () => {
    const { custCookie, order } = await setupPendingRazorpayOrder({ stock: 5, qty: 2 });
    const paymentId = 'pay_test_999';
    const validSignature = crypto
      .createHmac('sha256', TEST_RZP_SECRET)
      .update(`${order.razorpayOrderId}|${paymentId}`)
      .digest('hex');

    const res = await fetch(`${baseUrl}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        orderId: order._id,
        razorpay_order_id: order.razorpayOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSignature,
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.order.paymentStatus, 'PAID');
    assert.equal(body.order.razorpayPaymentId, paymentId);
  });

  it('rejects tampered Razorpay signature (400), marks FAILED/CANCELLED, and releases stock', async () => {
    const { custCookie, product, order } = await setupPendingRazorpayOrder({ stock: 5, qty: 2 });

    // Stock was decremented to 3 during reservation
    assert.equal((await Product.findById(product._id)).variants[0].stock, 3);

    const res = await fetch(`${baseUrl}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        orderId: order._id,
        razorpay_order_id: order.razorpayOrderId,
        razorpay_payment_id: 'pay_fake',
        razorpay_signature: 'invalid_signature_hex',
      }),
    });
    assert.equal(res.status, 400);

    const updatedOrder = await Order.findById(order._id);
    assert.equal(updatedOrder.paymentStatus, 'FAILED');
    assert.equal(updatedOrder.status, 'CANCELLED');

    // Stock restored back to 5
    const restoredProduct = await Product.findById(product._id);
    assert.equal(restoredProduct.variants[0].stock, 5);
  });

  it('releases stock once on abandoned payment (/fail) and stays idempotent on repeat calls', async () => {
    const { custCookie, product, order } = await setupPendingRazorpayOrder({ stock: 5, qty: 2 });

    const fail1 = await fetch(`${baseUrl}/api/payments/razorpay/fail`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({ orderId: order._id, reason: 'User closed modal' }),
    });
    assert.equal(fail1.status, 200);
    assert.equal((await Product.findById(product._id)).variants[0].stock, 5);

    // Repeat call must NOT double-increment stock
    const fail2 = await fetch(`${baseUrl}/api/payments/razorpay/fail`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({ orderId: order._id }),
    });
    assert.equal(fail2.status, 200);
    assert.equal((await Product.findById(product._id)).variants[0].stock, 5);
  });
});
