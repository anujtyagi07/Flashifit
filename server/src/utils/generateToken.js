import jwt from 'jsonwebtoken';

export const AUTH_COOKIE_NAME = 'flashfit_token';

/**
 * Signs a JWT and attaches it to an httpOnly cookie on the response.
 * Using httpOnly prevents client-side JS (and XSS) from reading the token.
 */
export const sendAuthCookie = (res, user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured in environment variables');
  }

  const token = jwt.sign(
    { userId: user._id.toString(), role: user.role },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  const isProd = process.env.NODE_ENV === 'production';

  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    // In production (separate Vercel + Render domains), cross-site cookies require sameSite: 'none'
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return token;
};

/**
 * Clears the auth cookie on logout using matching cookie flags.
 */
export const clearAuthCookie = (res) => {
  const isProd = process.env.NODE_ENV === 'production';

  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
  });
};
