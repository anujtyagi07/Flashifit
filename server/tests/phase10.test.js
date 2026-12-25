import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Store from '../src/models/Store.js';
import Rider from '../src/models/Rider.js';
import Category from '../src/models/Category.js';
import Product from '../src/models/Product.js';
import Order from '../src/models/Order.js';
import { lookupNcrPincode } from '../src/utils/ncrPincodes.js';

let server;
let baseUrl;

const loginAdmin = async () => {
  const admin = await User.create({
    name: 'Super Admin',
    email: 'admin@flashfit.in',
    password: 'password123',
    role: 'ADMIN',
  });
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@flashfit.in', password: 'password123' }),
  });
  return { admin, cookie: res.headers.get('set-cookie').split(';')[0] };
};

describe('Phase 10 — Admin Dashboard', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase10');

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
      Rider.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Store.deleteMany({}),
      Rider.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('returns stats, blocks/unblocks users, and prevents self-block', async () => {
    const { admin, cookie: adminCookie } = await loginAdmin();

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

    // Non-admin rejected
    const forbidden = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Cookie: custCookie },
    });
    assert.equal(forbidden.status, 403);

    // Admin stats
    const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Cookie: adminCookie },
    });
    const statsBody = await statsRes.json();
    assert.equal(statsRes.status, 200);
    assert.equal(statsBody.stats.totalUsers, 2);

    // Self-block rejected
    const selfBlock = await fetch(`${baseUrl}/api/admin/users/${admin._id}/block`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ isBlocked: true }),
    });
    assert.equal(selfBlock.status, 400);

    // Block customer -> subsequent /me returns 403
    const blockRes = await fetch(`${baseUrl}/api/admin/users/${customer._id}/block`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ isBlocked: true }),
    });
    assert.equal(blockRes.status, 200);

    const blockedMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: custCookie },
    });
    assert.equal(blockedMe.status, 403);
  });

  it('allows Admin to cancel PACKED orders and restores stock, blocks cancelling DELIVERED', async () => {
    const { cookie: adminCookie } = await loginAdmin();

    const storeOwner = await User.create({
      name: 'Owner',
      email: 'owner@flashfit.in',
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
      title: 'Tee',
      price: 500,
      variants: [{ size: 'M', color: 'Black', stock: 3 }],
    });

    const customer = await User.create({
      name: 'Cust',
      email: 'c@flashfit.in',
      password: 'password123',
      role: 'CUSTOMER',
    });

    const order = await Order.create({
      customer: customer._id,
      store: store._id,
      items: [
        {
          product: product._id,
          title: 'Tee',
          price: 500,
          size: 'M',
          color: 'Black',
          quantity: 2,
        },
      ],
      deliveryAddress: {
        fullName: 'Cust',
        phone: '9876543210',
        street: 'HKV',
        city: 'New Delhi',
        pincode: '110016',
      },
      subtotal: 1000,
      deliveryFee: 0,
      totalAmount: 1000,
      paymentMethod: 'COD',
      status: 'PACKED',
    });

    const cancelRes = await fetch(`${baseUrl}/api/admin/orders/${order._id}/cancel`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ note: 'Customer requested support cancel' }),
    });
    assert.equal(cancelRes.status, 200);
    assert.equal((await Product.findById(product._id)).variants[0].stock, 5);

    // DELIVERED cannot be cancelled
    await Order.findByIdAndUpdate(order._id, { status: 'DELIVERED' });
    const lateRes = await fetch(`${baseUrl}/api/admin/orders/${order._id}/cancel`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({}),
    });
    assert.equal(lateRes.status, 400);
  });
});
