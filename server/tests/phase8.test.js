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

const createStoreWithProduct = async ({ email, storeName }) => {
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: storeName, email, password: 'password123', role: 'STORE' }),
  });
  const cookie = regRes.headers.get('set-cookie').split(';')[0];
  const { user } = await regRes.json();

  const pin = lookupNcrPincode('110016');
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
    price: 799,
    variants: [{ size: 'M', color: 'Black', stock: 5 }],
  });
  return { cookie, store, product };
};

const placeCustomerOrder = async (productId) => {
  const custRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Customer',
      email: `c_${Date.now()}@flashfit.in`,
      password: 'password123',
      role: 'CUSTOMER',
    }),
  });
  const custCookie = custRes.headers.get('set-cookie').split(';')[0];

  const orderRes = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: custCookie },
    body: JSON.stringify({
      items: [{ productId, size: 'M', color: 'Black', quantity: 2 }],
      deliveryAddress: {
        fullName: 'Customer',
        phone: '9876543210',
        street: 'HKV',
        pincode: '110016',
      },
    }),
  });
  const { order } = await orderRes.json();
  return order;
};

describe('Phase 8 — Store Order Handling', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase8');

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

  it('allows store to accept and pack its own orders, blocks other stores (403) and invalid jumps (400)', async () => {
    const storeA = await createStoreWithProduct({ email: 'sa@flashfit.in', storeName: 'Store A' });
    const storeB = await createStoreWithProduct({ email: 'sb@flashfit.in', storeName: 'Store B' });
    const order = await placeCustomerOrder(storeA.product._id);

    // Store A sees its order
    const listRes = await fetch(`${baseUrl}/api/orders/store/mine`, {
      headers: { Cookie: storeA.cookie },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.orders.length, 1);

    // Store B cannot update Store A's order
    const crossRes = await fetch(`${baseUrl}/api/orders/${order._id}/store-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: storeB.cookie },
      body: JSON.stringify({ status: 'ACCEPTED' }),
    });
    assert.equal(crossRes.status, 403);

    // Invalid jump: PLACED -> PACKED directly
    const jumpRes = await fetch(`${baseUrl}/api/orders/${order._id}/store-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: storeA.cookie },
      body: JSON.stringify({ status: 'PACKED' }),
    });
    assert.equal(jumpRes.status, 400);

    // Valid: PLACED -> ACCEPTED -> PACKED
    const accRes = await fetch(`${baseUrl}/api/orders/${order._id}/store-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: storeA.cookie },
      body: JSON.stringify({ status: 'ACCEPTED' }),
    });
    assert.equal(accRes.status, 200);
    assert.equal((await accRes.json()).order.status, 'ACCEPTED');

    const packRes = await fetch(`${baseUrl}/api/orders/${order._id}/store-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: storeA.cookie },
      body: JSON.stringify({ status: 'PACKED' }),
    });
    assert.equal(packRes.status, 200);
    assert.equal((await packRes.json()).order.status, 'PACKED');
  });

  it('restores stock when store cancels a PLACED order', async () => {
    const storeA = await createStoreWithProduct({ email: 'sa@flashfit.in', storeName: 'Store A' });
    const order = await placeCustomerOrder(storeA.product._id);

    // Stock dropped from 5 to 3
    assert.equal((await Product.findById(storeA.product._id)).variants[0].stock, 3);

    const cancelRes = await fetch(`${baseUrl}/api/orders/${order._id}/store-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: storeA.cookie },
      body: JSON.stringify({ status: 'CANCELLED', note: 'Item damaged' }),
    });
    assert.equal(cancelRes.status, 200);

    // Stock restored to 5
    assert.equal((await Product.findById(storeA.product._id)).variants[0].stock, 5);
  });
});
