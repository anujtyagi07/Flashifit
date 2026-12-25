import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';

let server;
let baseUrl;

describe('Phase 1 — Auth & Roles', () => {
  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_flashfit';
    await mongoose.connect('mongodb://127.0.0.1:27017/flashfit_test_auth');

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

  it('registers a CUSTOMER, sets httpOnly cookie, and fetches /me', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Sharma',
        email: 'aarav@flashfit.in',
        password: 'password123',
        role: 'CUSTOMER',
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.user.email, 'aarav@flashfit.in');
    assert.equal(body.user.role, 'CUSTOMER');
    assert.equal(body.user.password, undefined);

    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie, 'Expected httpOnly cookie to be set');
    assert.match(setCookie, /flashfit_token=/);
    assert.match(setCookie, /HttpOnly/i);

    const cookieHeader = setCookie.split(';')[0];
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieHeader },
    });
    const meBody = await meRes.json();

    assert.equal(meRes.status, 200);
    assert.equal(meBody.user.email, 'aarav@flashfit.in');
  });

  it('rejects self-registration as ADMIN with 403', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Fake Admin',
        email: 'admin@flashfit.in',
        password: 'password123',
        role: 'ADMIN',
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 403);
    assert.match(body.message, /Invalid role/);
  });

  it('rejects duplicate email registration with 409', async () => {
    const payload = {
      name: 'Priya',
      email: 'priya@flashfit.in',
      password: 'password123',
    };
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(dupRes.status, 409);
  });

  it('rejects wrong password on login with 401 and allows valid login', async () => {
    await User.create({
      name: 'Rohan',
      email: 'rohan@flashfit.in',
      password: 'password123',
      role: 'STORE',
    });

    const badRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'rohan@flashfit.in', password: 'wrongpassword' }),
    });
    assert.equal(badRes.status, 401);

    const goodRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'rohan@flashfit.in', password: 'password123' }),
    });
    const goodBody = await goodRes.json();
    assert.equal(goodRes.status, 200);
    assert.equal(goodBody.user.role, 'STORE');
  });

  it('returns 401 when accessing /me without a token', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(res.status, 401);
  });

  it('returns 403 when a CUSTOMER accesses an ADMIN-only route', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Customer One',
        email: 'c1@flashfit.in',
        password: 'password123',
        role: 'CUSTOMER',
      }),
    });
    const cookieHeader = regRes.headers.get('set-cookie').split(';')[0];

    const adminRes = await fetch(`${baseUrl}/api/auth/admin-check`, {
      headers: { Cookie: cookieHeader },
    });
    const adminBody = await adminRes.json();

    assert.equal(adminRes.status, 403);
    assert.match(adminBody.message, /Access denied/);
  });
});
