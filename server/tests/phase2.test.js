import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Store from '../src/models/Store.js';
import Rider from '../src/models/Rider.js';

let server;
let baseUrl;

const registerAndGetCookie = async ({ name, email, role }) => {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password: 'password123', role }),
  });
  return res.headers.get('set-cookie').split(';')[0];
};

const loginAsAdminAndGetCookie = async () => {
  await User.create({
    name: 'Admin User',
    email: 'admin@flashfit.in',
    password: 'password123',
    role: 'ADMIN',
  });
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@flashfit.in', password: 'password123' }),
  });
  return res.headers.get('set-cookie').split(';')[0];
};

describe('Phase 2 — Store & Rider Registration + Admin Approval', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase2');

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
    await Promise.all([User.deleteMany({}), Store.deleteMany({}), Rider.deleteMany({})]);
  });

  after(async () => {
    await Promise.all([User.deleteMany({}), Store.deleteMany({}), Rider.deleteMany({})]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('allows STORE to register with NCR pincode, rejects duplicate & non-NCR pincode', async () => {
    const storeCookie = await registerAndGetCookie({
      name: 'Store Owner',
      email: 'store@flashfit.in',
      role: 'STORE',
    });

    // Non-NCR pincode (Mumbai 400001) should fail
    const badPinRes = await fetch(`${baseUrl}/api/stores/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: storeCookie },
      body: JSON.stringify({
        name: 'HKV Dark Store',
        type: 'DARK_STORE',
        address: 'Hauz Khas Village',
        pincode: '400001',
      }),
    });
    assert.equal(badPinRes.status, 400);

    // Valid NCR pincode (110016 Hauz Khas)
    const okRes = await fetch(`${baseUrl}/api/stores/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: storeCookie },
      body: JSON.stringify({
        name: 'HKV Dark Store',
        type: 'DARK_STORE',
        address: 'Hauz Khas Village',
        pincode: '110016',
      }),
    });
    const okBody = await okRes.json();

    assert.equal(okRes.status, 201);
    assert.equal(okBody.store.status, 'PENDING');
    assert.equal(okBody.store.city, 'New Delhi');
    assert.equal(okBody.store.deliveryRadiusKm, 5);

    // Duplicate registration should return 409
    const dupRes = await fetch(`${baseUrl}/api/stores/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: storeCookie },
      body: JSON.stringify({
        name: 'Another Store',
        type: 'REGULAR_SHOP',
        address: 'CP',
        pincode: '110001',
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  it('rejects CUSTOMER from registering a store (403)', async () => {
    const custCookie = await registerAndGetCookie({
      name: 'Customer',
      email: 'cust@flashfit.in',
      role: 'CUSTOMER',
    });

    const res = await fetch(`${baseUrl}/api/stores/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        name: 'Fake Store',
        type: 'REGULAR_SHOP',
        address: 'Noida',
        pincode: '201301',
      }),
    });
    assert.equal(res.status, 403);
  });

  it('allows RIDER registration with valid NCR pincode and validates vehicleNumber', async () => {
    const riderCookie = await registerAndGetCookie({
      name: 'Vikram Rider',
      email: 'rider@flashfit.in',
      role: 'RIDER',
    });

    const missingVehicleRes = await fetch(`${baseUrl}/api/riders/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: riderCookie },
      body: JSON.stringify({ vehicleType: 'BIKE', pincode: '201301' }),
    });
    assert.equal(missingVehicleRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/riders/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: riderCookie },
      body: JSON.stringify({
        vehicleType: 'BIKE',
        vehicleNumber: 'UP16AB1234',
        licenseNumber: 'DL-123456',
        pincode: '201301',
      }),
    });
    const okBody = await okRes.json();

    assert.equal(okRes.status, 201);
    assert.equal(okBody.rider.status, 'PENDING');
    assert.equal(okBody.rider.city, 'Noida');
  });

  it('allows ADMIN to approve store and block rider, and rejects non-admin access', async () => {
    const storeCookie = await registerAndGetCookie({
      name: 'Store Owner',
      email: 's2@flashfit.in',
      role: 'STORE',
    });
    const storeRes = await fetch(`${baseUrl}/api/stores/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: storeCookie },
      body: JSON.stringify({
        name: 'Galleria Boutique',
        type: 'REGULAR_SHOP',
        address: 'DLF Phase 4',
        pincode: '122009',
      }),
    });
    const { store } = await storeRes.json();

    const riderCookie = await registerAndGetCookie({
      name: 'Rider Two',
      email: 'r2@flashfit.in',
      role: 'RIDER',
    });
    const riderRes = await fetch(`${baseUrl}/api/riders/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: riderCookie },
      body: JSON.stringify({ vehicleType: 'CYCLE', pincode: '122001' }),
    });
    const { rider } = await riderRes.json();

    // Non-admin cannot access admin endpoints
    const forbiddenRes = await fetch(`${baseUrl}/api/admin/stores`, {
      headers: { Cookie: storeCookie },
    });
    assert.equal(forbiddenRes.status, 403);

    const adminCookie = await loginAsAdminAndGetCookie();

    // Admin approves store
    const approveRes = await fetch(`${baseUrl}/api/admin/stores/${store._id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'APPROVED' }),
    });
    const approveBody = await approveRes.json();
    assert.equal(approveRes.status, 200);
    assert.equal(approveBody.store.status, 'APPROVED');

    // Admin blocks rider
    const blockRes = await fetch(`${baseUrl}/api/admin/riders/${rider._id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'BLOCKED', statusNote: 'Incomplete docs' }),
    });
    const blockBody = await blockRes.json();
    assert.equal(blockRes.status, 200);
    assert.equal(blockBody.rider.status, 'BLOCKED');
  });
});
