import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Store from '../src/models/Store.js';
import Category from '../src/models/Category.js';
import Product from '../src/models/Product.js';
import Order from '../src/models/Order.js';
import { lookupNcrPincode } from '../src/utils/ncrPincodes.js';

let server;
let baseUrl;

const setupStoreAndProduct = async ({ email, storeName, pincode = '110016', price = 799, stock = 3 }) => {
  const user = await User.create({ name: storeName, email, password: 'password123', role: 'STORE' });
  const pin = lookupNcrPincode(pincode);
  const store = await Store.create({
    owner: user._id,
    name: storeName,
    type: 'DARK_STORE',
    address: pin.area,
    pincode: pin.pincode,
    city: pin.city,
    location: { lat: pin.lat, lng: pin.lng },
    status: 'APPROVED',
  });
  const category = await Category.findOneAndUpdate(
    { slug: 'tees' },
    { name: 'Tees', slug: 'tees' },
    { upsert: true, new: true }
  );
  const product = await Product.create({
    store: store._id,
    category: category._id,
    title: `${storeName} Tee`,
    price,
    variants: [{ size: 'M', color: 'Black', stock }],
  });
  return { store, product };
};

const registerCustomer = async (email = 'cust@flashfit.in') => {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Aarav', email, password: 'password123', role: 'CUSTOMER' }),
  });
  return res.headers.get('set-cookie').split(';')[0];
};

describe('Phase 6 — Cart & COD Checkout', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase6');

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

  it('creates COD order with server-side pricing and decrements stock atomically', async () => {
    const { product } = await setupStoreAndProduct({
      email: 's1@flashfit.in',
      storeName: 'HKV Store',
      price: 500,
      stock: 4,
    });
    const custCookie = await registerCustomer();

    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        // Attacker tries sending price: 1 — backend must ignore it
        items: [{ productId: product._id, size: 'M', color: 'Black', quantity: 2, price: 1 }],
        deliveryAddress: {
          fullName: 'Aarav',
          phone: '9876543210',
          street: 'Hauz Khas Enclave',
          pincode: '110016',
        },
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.order.subtotal, 1000);
    assert.equal(body.order.deliveryFee, 0);
    assert.equal(body.order.totalAmount, 1000);
    assert.equal(body.order.paymentMethod, 'COD');
    assert.equal(body.order.status, 'PLACED');

    const updatedProd = await Product.findById(product._id);
    assert.equal(updatedProd.variants[0].stock, 2);
  });

  it('rejects out-of-stock orders (400), multi-store carts (400), and non-NCR pincodes (400)', async () => {
    const { product: p1 } = await setupStoreAndProduct({
      email: 's1@flashfit.in',
      storeName: 'Store 1',
      stock: 1,
    });
    const { product: p2 } = await setupStoreAndProduct({
      email: 's2@flashfit.in',
      storeName: 'Store 2',
      stock: 5,
    });
    const custCookie = await registerCustomer();

    // Out of stock
    const oosRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        items: [{ productId: p1._id, size: 'M', color: 'Black', quantity: 3 }],
        deliveryAddress: {
          fullName: 'Aarav',
          phone: '9876543210',
          street: 'HKV',
          pincode: '110016',
        },
      }),
    });
    assert.equal(oosRes.status, 400);
    const unchanged = await Product.findById(p1._id);
    assert.equal(unchanged.variants[0].stock, 1);

    // Multi-store cart
    const multiRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        items: [
          { productId: p1._id, size: 'M', color: 'Black', quantity: 1 },
          { productId: p2._id, size: 'M', color: 'Black', quantity: 1 },
        ],
        deliveryAddress: {
          fullName: 'Aarav',
          phone: '9876543210',
          street: 'HKV',
          pincode: '110016',
        },
      }),
    });
    assert.equal(multiRes.status, 400);

    // Non-NCR pincode
    const nonNcrRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        items: [{ productId: p1._id, size: 'M', color: 'Black', quantity: 1 }],
        deliveryAddress: {
          fullName: 'Aarav',
          phone: '9876543210',
          street: 'Bandra',
          pincode: '400001',
        },
      }),
    });
    assert.equal(nonNcrRes.status, 400);
  });

  it('restores stock on customer cancel while PLACED, and blocks cancel once PACKED', async () => {
    const { product } = await setupStoreAndProduct({
      email: 's1@flashfit.in',
      storeName: 'Store 1',
      stock: 5,
    });
    const custCookie = await registerCustomer();

    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        items: [{ productId: product._id, size: 'M', color: 'Black', quantity: 2 }],
        deliveryAddress: {
          fullName: 'Aarav',
          phone: '9876543210',
          street: 'HKV',
          pincode: '110016',
        },
      }),
    });
    const { order } = await orderRes.json();

    // Cancel while PLACED -> 200 & stock restored to 5
    const cancelRes = await fetch(`${baseUrl}/api/orders/${order._id}/cancel`, {
      method: 'PATCH',
      headers: { Cookie: custCookie },
    });
    assert.equal(cancelRes.status, 200);
    const restored = await Product.findById(product._id);
    assert.equal(restored.variants[0].stock, 5);

    // Order already PACKED cannot be cancelled by customer
    await Order.findByIdAndUpdate(order._id, { status: 'PACKED' });
    const lateCancel = await fetch(`${baseUrl}/api/orders/${order._id}/cancel`, {
      method: 'PATCH',
      headers: { Cookie: custCookie },
    });
    assert.equal(lateCancel.status, 400);
  });
});
