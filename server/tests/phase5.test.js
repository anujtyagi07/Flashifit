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

const createStore = async ({ email, name, pincode, status }) => {
  const user = await User.create({ name, email, password: 'password123', role: 'STORE' });
  const pin = lookupNcrPincode(pincode);
  return Store.create({
    owner: user._id,
    name,
    type: 'DARK_STORE',
    address: pin.area,
    pincode: pin.pincode,
    city: pin.city,
    location: { lat: pin.lat, lng: pin.lng },
    status,
  });
};

describe('Phase 5 — Browse, Search & Filters', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase5');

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

  it('rejects non-NCR pincode on /browse with 400', async () => {
    const res = await fetch(`${baseUrl}/api/products/browse?pincode=400001`);
    assert.equal(res.status, 400);
  });

  it('returns only products from APPROVED nearby stores and filters by category, size, color, price, and search', async () => {
    const tees = await Category.create({ name: 'Tees', slug: 'tees' });
    const jackets = await Category.create({ name: 'Jackets', slug: 'jackets' });

    const approvedNear = await createStore({
      email: 'near@flashfit.in',
      name: 'HKV Store',
      pincode: '110016',
      status: 'APPROVED',
    });
    const pendingNear = await createStore({
      email: 'pending@flashfit.in',
      name: 'Pending Store',
      pincode: '110016',
      status: 'PENDING',
    });
    const approvedFar = await createStore({
      email: 'far@flashfit.in',
      name: 'Far Noida Store',
      pincode: '201306',
      status: 'APPROVED',
    });

    const p1 = await Product.create({
      store: approvedNear._id,
      category: tees._id,
      title: 'Boxy Black Tee',
      price: 799,
      variants: [{ size: 'M', color: 'Black', stock: 5 }],
    });
    await Product.create({
      store: approvedNear._id,
      category: jackets._id,
      title: 'Varsity Jacket',
      price: 2499,
      variants: [{ size: 'L', color: 'Green', stock: 2 }],
    });
    const pendingProd = await Product.create({
      store: pendingNear._id,
      category: tees._id,
      title: 'Hidden Pending Tee',
      price: 599,
      variants: [{ size: 'M', color: 'Black', stock: 5 }],
    });
    await Product.create({
      store: approvedFar._id,
      category: tees._id,
      title: 'Far Away Tee',
      price: 699,
      variants: [{ size: 'M', color: 'Black', stock: 5 }],
    });

    // Unfiltered browse for 110016 -> only 2 products from approvedNear
    const allRes = await fetch(`${baseUrl}/api/products/browse?pincode=110016`);
    const allBody = await allRes.json();
    assert.equal(allRes.status, 200);
    assert.equal(allBody.products.length, 2);

    // Filter by category, size, color, price, search
    const filteredRes = await fetch(
      `${baseUrl}/api/products/browse?pincode=110016&category=${tees._id}&size=M&color=black&minPrice=500&maxPrice=1000&search=boxy`
    );
    const filteredBody = await filteredRes.json();
    assert.equal(filteredRes.status, 200);
    assert.equal(filteredBody.products.length, 1);
    assert.equal(filteredBody.products[0]._id, p1._id.toString());

    // Product detail: approved returns 200, pending returns 404
    const detailOk = await fetch(`${baseUrl}/api/products/${p1._id}`);
    assert.equal(detailOk.status, 200);

    const detailPending = await fetch(`${baseUrl}/api/products/${pendingProd._id}`);
    assert.equal(detailPending.status, 404);
  });
});
