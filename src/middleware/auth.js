import { randomBytes } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { getActiveAccount } from '../models/accounts/authentication.js';
import { httpError } from './global.js';

export const formToken = (req, res, next) => {
  req.session.csrfToken ??= randomBytes(32).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;
  next();
};

export const verifyForm = (req, res, next) => {
  if (!req.session.csrfToken || req.body?._csrf !== req.session.csrfToken) {
    return next(httpError(403, 'Invalid form token'));
  }

  formToken(req, res, next);
};

// Logout adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/login.js
export const endSession = (req, res, next, destination) => {
  res.clearCookie('connect.sid');
  req.session.destroy(error => {
    if (error) return next(error);
    res.redirect(303, destination);
  });
};

// Signed-in view data adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/middleware/global.js
export const loadAccount = async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!req.session.accountId) return next();

  // Roles and access can change during a session.
  res.locals.user = await getActiveAccount(req.session.accountId);
  if (!res.locals.user) return endSession(req, res, next, '/login');

  // Every signed-in page includes a logout form.
  formToken(req, res, next);
};

export const requireGuest = (req, res, next) => {
  if (res.locals.user) {
    return res.redirect(req.method === 'POST' ? 303 : 302, '/dashboard');
  }
  next();
};

// Login check adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/middleware/auth.js
export const requireLogin = (req, res, next) => {
  if (!res.locals.user) return res.redirect('/login');
  next();
};

// CSE 340 concept — Account Management and Role-Based Access Control.
// Mobility EHR adds this role check because anyone can enter an admin URL.
export const requireAdmin = (req, res, next) => {
  if (res.locals.user?.role !== 'admin') {
    return next(httpError(403, 'Admin access required'));
  }
  next();
};

export const limitAttempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  handler: (req, res, next) => next(httpError(429, 'Too many attempts')),
});
