import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Store from '../src/models/Store.js';
import Category from '../src/models/Category.js';
import Product from '../src/models/Product.js';
import { lookupNcrPincode } from '../src/utils/ncrPincodes.js';

let server;
let baseUrl;

describe('Phase 11 — AI Shopping Assistant', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    delete process.env.GEMINI_API_KEY; // Test deterministic grounded fallback in CI
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase11');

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
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Store.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('rejects empty prompt or non-NCR pincode with 400', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/ai/assist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '', pincode: '110016' }),
    });
    assert.equal(emptyRes.status, 400);

    const badPinRes = await fetch(`${baseUrl}/api/ai/assist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'black tee', pincode: '400001' }),
    });
    assert.equal(badPinRes.status, 400);
  });

  it('recommends only in-stock products from APPROVED nearby stores matching prompt & budget', async () => {
    const owner = await User.create({
      name: 'Owner',
      email: 'owner@flashfit.in',
      password: 'password123',
      role: 'STORE',
    });
    const pin = lookupNcrPincode('110016');
    const store = await Store.create({
      owner: owner._id,
      name: 'HKV Store',
      type: 'DARK_STORE',
      address: pin.area,
      pincode: pin.pincode,
      city: pin.city,
      location: { lat: pin.lat, lng: pin.lng },
      status: 'APPROVED',
    });
    const category = await Category.create({ name: 'Tees', slug: 'tees' });

    const inStockBlack = await Product.create({
      store: store._id,
      category: category._id,
      title: 'All-Black Party Tee',
      price: 899,
      variants: [{ size: 'M', color: 'Black', stock: 5 }],
    });

    // Out of stock — must NOT be recommended
    await Product.create({
      store: store._id,
      category: category._id,
      title: 'Black Sold Out Tee',
      price: 799,
      variants: [{ size: 'M', color: 'Black', stock: 0 }],
    });

    // Over budget — must NOT be recommended for "under 1000"
    await Product.create({
      store: store._id,
      category: category._id,
      title: 'Black Designer Jacket',
      price: 2999,
      variants: [{ size: 'L', color: 'Black', stock: 3 }],
    });

    const res = await fetch(`${baseUrl}/api/ai/assist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'black party outfit under 1000', pincode: '110016' }),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.recommendations.length, 1);
    assert.equal(body.recommendations[0]._id, inStockBlack._id.toString());
  });
});
