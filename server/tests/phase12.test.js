import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';

let server;
let baseUrl;

const registerRole = async (role, email) => {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: role, email, password: 'password123', role }),
  });
  return res.headers.get('set-cookie').split(';')[0];
};

describe('Phase 12 — Security Headers, CastError & Cross-Role Isolation', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_phase12');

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
    await User.deleteMany({});
  });

  after(async () => {
    await User.deleteMany({});
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('sets helmet security headers and rate-limit headers', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('ratelimit-limit'));
  });

  it('returns 400 (not 500) for malformed MongoDB ObjectIds', async () => {
    const res = await fetch(`${baseUrl}/api/products/not-a-valid-object-id`);
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.message, 'Invalid ID format');
  });

  it('enforces strict cross-role isolation across Customer, Store, Rider, and Admin endpoints', async () => {
    const custCookie = await registerRole('CUSTOMER', 'c@flashfit.in');
    const storeCookie = await registerRole('STORE', 's@flashfit.in');
    const riderCookie = await registerRole('RIDER', 'r@flashfit.in');

    // Unauthenticated -> 401
    assert.equal((await fetch(`${baseUrl}/api/orders/mine`)).status, 401);

    // Cross-role -> 403
    assert.equal(
      (await fetch(`${baseUrl}/api/orders/store/mine`, { headers: { Cookie: riderCookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/riders/orders/mine`, { headers: { Cookie: storeCookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/stats`, { headers: { Cookie: custCookie } })).status,
      403
    );
  });
});
