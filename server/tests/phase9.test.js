import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Store from '../src/models/Store.js';
import Rider from '../src/models/Rider.js';
import Order from '../src/models/Order.js';
import { lookupNcrPincode } from '../src/utils/ncrPincodes.js';

let server;
let baseUrl;

const createRiderWithStatus = async ({ email, name, status }) => {
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password: 'password123', role: 'RIDER' }),
  });
  const cookie = regRes.headers.get('set-cookie').split(';')[0];

  const rRes = await fetch(`${baseUrl}/api/riders/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ vehicleType: 'CYCLE', pincode: '110016' }),
  });
  const { rider } = await rRes.json();

  if (status !== 'PENDING') {
    await Rider.findByIdAndUpdate(rider._id, { status });
  }
  return { cookie, rider };
};

const seedPackedOrder = async () => {
  const customer = await User.create({
    name: 'Customer',
    email: 'cust@flashfit.in',
    password: 'password123',
    role: 'CUSTOMER',
  });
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

  return Order.create({
    customer: customer._id,
    store: store._id,
    items: [
      {
        product: new mongoose.Types.ObjectId(),
        title: 'Boxy Tee',
        price: 799,
        size: 'M',
        color: 'Black',
        quantity: 1,
      },
    ],
    deliveryAddress: {
      fullName: 'Customer',
      phone: '9876543210',
      street: 'HKV',
      area: 'Hauz Khas',
      city: 'New Delhi',
      pincode: '110016',
    },
    subtotal: 799,
    deliveryFee: 40,
    totalAmount: 839,
    paymentMethod: 'COD',
    paymentStatus: 'PENDING',
    status: 'PACKED',
  });
};

describe('Phase 9 — Rider Delivery & Concurrency Lock', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase9');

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
      Order.deleteMany({}),
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Store.deleteMany({}),
      Rider.deleteMany({}),
      Order.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('blocks PENDING rider from going online (403)', async () => {
    const { cookie } = await createRiderWithStatus({
      email: 'pending@flashfit.in',
      name: 'Pending Rider',
      status: 'PENDING',
    });

    const res = await fetch(`${baseUrl}/api/riders/availability`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ isOnline: true }),
    });
    assert.equal(res.status, 403);
  });

  it('allows only ONE rider to claim an order under concurrent clicks, then completes PICKED_UP -> DELIVERED', async () => {
    const r1 = await createRiderWithStatus({
      email: 'r1@flashfit.in',
      name: 'Rider One',
      status: 'APPROVED',
    });
    const r2 = await createRiderWithStatus({
      email: 'r2@flashfit.in',
      name: 'Rider Two',
      status: 'APPROVED',
    });
    const order = await seedPackedOrder();

    // Both riders go online
    await Promise.all([
      fetch(`${baseUrl}/api/riders/availability`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: r1.cookie },
        body: JSON.stringify({ isOnline: true }),
      }),
      fetch(`${baseUrl}/api/riders/availability`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: r2.cookie },
        body: JSON.stringify({ isOnline: true }),
      }),
    ]);

    // Both click Accept simultaneously
    const [res1, res2] = await Promise.all([
      fetch(`${baseUrl}/api/riders/orders/${order._id}/accept`, {
        method: 'POST',
        headers: { Cookie: r1.cookie },
      }),
      fetch(`${baseUrl}/api/riders/orders/${order._id}/accept`, {
        method: 'POST',
        headers: { Cookie: r2.cookie },
      }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const winnerCookie = res1.status === 200 ? r1.cookie : r2.cookie;
    const loserCookie = res1.status === 200 ? r2.cookie : r1.cookie;

    // Loser cannot update winner's order (403)
    const hijackRes = await fetch(`${baseUrl}/api/riders/orders/${order._id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: loserCookie },
      body: JSON.stringify({ status: 'PICKED_UP' }),
    });
    assert.equal(hijackRes.status, 403);

    // Winner marks PICKED_UP -> DELIVERED
    const pickRes = await fetch(`${baseUrl}/api/riders/orders/${order._id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: winnerCookie },
      body: JSON.stringify({ status: 'PICKED_UP' }),
    });
    assert.equal(pickRes.status, 200);
    assert.equal((await pickRes.json()).order.status, 'PICKED_UP');

    const delivRes = await fetch(`${baseUrl}/api/riders/orders/${order._id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: winnerCookie },
      body: JSON.stringify({ status: 'DELIVERED' }),
    });
    const delivBody = await delivRes.json();
    assert.equal(delivRes.status, 200);
    assert.equal(delivBody.order.status, 'DELIVERED');
    assert.equal(delivBody.order.paymentStatus, 'PAID');
  });
});
