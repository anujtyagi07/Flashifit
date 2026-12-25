import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { AUTH_COOKIE_NAME } from '../utils/generateToken.js';

/**
 * Verifies the JWT from the httpOnly cookie and attaches req.user.
 * Rejects unauthenticated or blocked users before any controller runs.
 */
export const protect = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    res.status(401);
    throw new Error('Not authorized: missing authentication token');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    res.status(401);
    throw new Error('Not authorized: invalid or expired token');
  }

  const user = await User.findById(decoded.userId);
  if (!user) {
    res.status(401);
    throw new Error('Not authorized: user no longer exists');
  }

  if (user.isBlocked) {
    res.status(403);
    throw new Error('Account is blocked. Please contact support.');
  }

  req.user = user;
  next();
});

/**
 * Role-based access control middleware.
 * Example usage: router.get('/admin-only', protect, authorize('ADMIN'), handler)
 */
export const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    res.status(403);
    throw new Error(`Access denied: requires ${allowedRoles.join(' or ')} role`);
  }
  next();
};
