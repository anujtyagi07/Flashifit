import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Store from '../src/models/Store.js';
import Category from '../src/models/Category.js';
import Product from '../src/models/Product.js';

let server;
let baseUrl;

const createStoreUserWithStore = async ({ email, storeName, status }) => {
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: storeName, email, password: 'password123', role: 'STORE' }),
  });
  const cookie = regRes.headers.get('set-cookie').split(';')[0];

  const storeRes = await fetch(`${baseUrl}/api/stores/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: storeName,
      type: 'DARK_STORE',
      address: 'Connaught Place',
      pincode: '110001',
    }),
  });
  const { store } = await storeRes.json();

  if (status !== 'PENDING') {
    await Store.findByIdAndUpdate(store._id, { status });
  }
  return { cookie, store };
};

describe('Phase 3 — Products, Categories & Stock', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase3');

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

  it('allows ADMIN to create categories and rejects non-admin', async () => {
    const { cookie: storeCookie } = await createStoreUserWithStore({
      email: 's1@flashfit.in',
      storeName: 'Store One',
      status: 'APPROVED',
    });

    const forbidden = await fetch(`${baseUrl}/api/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: storeCookie },
      body: JSON.stringify({ name: 'Streetwear' }),
    });
    assert.equal(forbidden.status, 403);

    const category = await Category.create({ name: 'Streetwear', slug: 'streetwear' });
    const pubRes = await fetch(`${baseUrl}/api/categories`);
    const pubBody = await pubRes.json();

    assert.equal(pubRes.status, 200);
    assert.equal(pubBody.categories.length, 1);
    assert.equal(pubBody.categories[0]._id, category._id.toString());
  });

  it('blocks PENDING store from creating products, allows APPROVED store, and rejects negative stock', async () => {
    const category = await Category.create({ name: 'Tees', slug: 'tees' });

    const { cookie: pendingCookie } = await createStoreUserWithStore({
      email: 'pending@flashfit.in',
      storeName: 'Pending Store',
      status: 'PENDING',
    });

    const pendingRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pendingCookie },
      body: JSON.stringify({
        title: 'Oversized Tee',
        categoryId: category._id,
        price: 799,
        variants: [{ size: 'M', color: 'Black', stock: 10 }],
      }),
    });
    assert.equal(pendingRes.status, 403);

    const { cookie: approvedCookie } = await createStoreUserWithStore({
      email: 'approved@flashfit.in',
      storeName: 'Approved Store',
      status: 'APPROVED',
    });

    // Negative stock must fail
    const negRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: approvedCookie },
      body: JSON.stringify({
        title: 'Oversized Tee',
        categoryId: category._id,
        price: 799,
        variants: [{ size: 'M', color: 'Black', stock: -2 }],
      }),
    });
    assert.equal(negRes.status, 400);

    // Valid product creation
    const okRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: approvedCookie },
      body: JSON.stringify({
        title: 'Oversized Tee',
        categoryId: category._id,
        price: 799,
        variants: [
          { size: 'M', color: 'Black', stock: 5 },
          { size: 'L', color: 'White', stock: 3 },
        ],
      }),
    });
    const okBody = await okRes.json();
    assert.equal(okRes.status, 201);
    assert.equal(okBody.product.variants.length, 2);

    // Stock update rejects negative and accepts 0
    const negStockPatch = await fetch(`${baseUrl}/api/products/${okBody.product._id}/stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: approvedCookie },
      body: JSON.stringify({ size: 'M', color: 'Black', stock: -1 }),
    });
    assert.equal(negStockPatch.status, 400);

    const zeroStockPatch = await fetch(`${baseUrl}/api/products/${okBody.product._id}/stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: approvedCookie },
      body: JSON.stringify({ size: 'M', color: 'Black', stock: 0 }),
    });
    const zeroBody = await zeroStockPatch.json();
    assert.equal(zeroStockPatch.status, 200);
    assert.equal(zeroBody.product.variants[0].stock, 0);
  });

  it('enforces store ownership on edit and delete (403 for other stores)', async () => {
    const category = await Category.create({ name: 'Jackets', slug: 'jackets' });

    const { cookie: storeACookie } = await createStoreUserWithStore({
      email: 'storea@flashfit.in',
      storeName: 'Store A',
      status: 'APPROVED',
    });
    const { cookie: storeBCookie } = await createStoreUserWithStore({
      email: 'storeb@flashfit.in',
      storeName: 'Store B',
      status: 'APPROVED',
    });

    const createRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: storeACookie },
      body: JSON.stringify({
        title: 'Denim Jacket',
        categoryId: category._id,
        price: 1999,
        variants: [{ size: 'L', color: 'Blue', stock: 4 }],
      }),
    });
    const { product } = await createRes.json();

    // Store B cannot edit or delete Store A's product
    const editOther = await fetch(`${baseUrl}/api/products/${product._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: storeBCookie },
      body: JSON.stringify({ price: 99 }),
    });
    assert.equal(editOther.status, 403);

    const deleteOther = await fetch(`${baseUrl}/api/products/${product._id}`, {
      method: 'DELETE',
      headers: { Cookie: storeBCookie },
    });
    assert.equal(deleteOther.status, 403);

    // Store A can delete its own product
    const deleteOwn = await fetch(`${baseUrl}/api/products/${product._id}`, {
      method: 'DELETE',
      headers: { Cookie: storeACookie },
    });
    assert.equal(deleteOwn.status, 200);
  });
});
