import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Store from '../src/models/Store.js';
import { lookupNcrPincode } from '../src/utils/ncrPincodes.js';

let server;
let baseUrl;

const seedStore = async ({ email, name, type, pincode, status }) => {
  const user = await User.create({
    name,
    email,
    password: 'password123',
    role: 'STORE',
  });
  const pin = lookupNcrPincode(pincode);
  return Store.create({
    owner: user._id,
    name,
    type,
    address: `${pin.area}, ${pin.city}`,
    pincode: pin.pincode,
    city: pin.city,
    location: { lat: pin.lat, lng: pin.lng },
    status,
  });
};

describe('Phase 4 — Pincode Check & Nearby Stores', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase4');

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
    await Promise.all([User.deleteMany({}), Store.deleteMany({})]);
  });

  after(async () => {
    await Promise.all([User.deleteMany({}), Store.deleteMany({})]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('rejects non-NCR and malformed pincodes with 400', async () => {
    const mumbaiRes = await fetch(`${baseUrl}/api/stores/pincode/400001`);
    const mumbaiBody = await mumbaiRes.json();
    assert.equal(mumbaiRes.status, 400);
    assert.match(mumbaiBody.message, /Delhi NCR/);

    const nearbyBad = await fetch(`${baseUrl}/api/stores/nearby?pincode=abc`);
    assert.equal(nearbyBad.status, 400);
  });

  it('returns only APPROVED stores within delivery range sorted by distance', async () => {
    // Customer checks 110016 (Hauz Khas)
    await seedStore({
      email: 's1@flashfit.in',
      name: 'Malviya Boutique',
      type: 'REGULAR_SHOP',
      pincode: '110017', // ~1.8 km from 110016
      status: 'APPROVED',
    });
    await seedStore({
      email: 's2@flashfit.in',
      name: 'HKV Dark Store',
      type: 'DARK_STORE',
      pincode: '110016', // 0 km from 110016
      status: 'APPROVED',
    });
    await seedStore({
      email: 's3@flashfit.in',
      name: 'Pending HKV Store',
      type: 'DARK_STORE',
      pincode: '110016',
      status: 'PENDING',
    });
    await seedStore({
      email: 's4@flashfit.in',
      name: 'Blocked HKV Store',
      type: 'DARK_STORE',
      pincode: '110016',
      status: 'BLOCKED',
    });
    await seedStore({
      email: 's5@flashfit.in',
      name: 'Greater Noida Store',
      type: 'REGULAR_SHOP',
      pincode: '201306', // >30 km away, outside 10 km radius
      status: 'APPROVED',
    });

    const res = await fetch(`${baseUrl}/api/stores/nearby?pincode=110016`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.location.city, 'New Delhi');
    assert.equal(body.location.area, 'Hauz Khas');
    assert.equal(body.stores.length, 2);

    // Closest first
    assert.equal(body.stores[0].name, 'HKV Dark Store');
    assert.equal(body.stores[0].distanceKm, 0);
    assert.equal(body.stores[1].name, 'Malviya Boutique');
    assert.ok(body.stores[1].distanceKm > 0 && body.stores[1].distanceKm <= 5);
  });
});
