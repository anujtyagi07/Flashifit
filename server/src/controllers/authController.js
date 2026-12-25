import User, { PUBLIC_REGISTER_ROLES } from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendAuthCookie, clearAuthCookie } from '../utils/generateToken.js';

const formatUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isBlocked: user.isBlocked,
  createdAt: user.createdAt,
});

/**
 * POST /api/auth/register
 * Public registration for CUSTOMER, STORE, and RIDER accounts.
 * Admin accounts cannot be self-registered for security.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role = 'CUSTOMER' } = req.body;

  if (!name?.trim() || !email?.trim() || !password) {
    res.status(400);
    throw new Error('Name, email, and password are required');
  }

  if (password.length < 6) {
    res.status(400);
    throw new Error('Password must be at least 6 characters');
  }

  const normalizedRole = String(role).toUpperCase();
  if (!PUBLIC_REGISTER_ROLES.includes(normalizedRole)) {
    res.status(403);
    throw new Error('Invalid role for registration. Allowed: CUSTOMER, STORE, RIDER');
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    res.status(409);
    throw new Error('An account with this email already exists');
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    phone: phone?.trim() || '',
    password,
    role: normalizedRole,
  });

  sendAuthCookie(res, user);

  res.status(201).json({
    message: 'Registration successful',
    user: formatUser(user),
  });
});

/**
 * POST /api/auth/login
 * Authenticates user by email & password and sets the httpOnly JWT cookie.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email?.trim() || !password) {
    res.status(400);
    throw new Error('Email and password are required');
  }

  // Explicitly select password since User schema hides it by default
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error('Invalid email or password');
  }

  if (user.isBlocked) {
    res.status(403);
    throw new Error('Your account has been blocked by an administrator');
  }

  sendAuthCookie(res, user);

  res.status(200).json({
    message: 'Login successful',
    user: formatUser(user),
  });
});

/**
 * POST /api/auth/logout
 * Clears the httpOnly auth cookie.
 */
export const logout = (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ message: 'Logged out successfully' });
};

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 */
export const getMe = (req, res) => {
  res.status(200).json({ user: formatUser(req.user) });
};
