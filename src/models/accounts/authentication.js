import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import db from '../db.js';

const BCRYPT_ROUNDS = 10;
const BCRYPT_MAX_BYTES = 72;

const hashCode = (code) => createHash('sha256').update(code).digest('hex');

export class PasswordValidationError extends Error {}

// Store only the hash so the setup code stays out of the database.
export const issueInvitation = async (accountId) => {
  const code = randomBytes(24).toString('base64url');
  const { rows } = await db.query(
    `UPDATE accounts SET setup_code_hash = $2, setup_expires_at = NOW() + INTERVAL '24 hours'
     WHERE account_id = $1 AND is_active AND password_hash IS NULL
     RETURNING email`,
    [accountId, hashCode(code)]
  );
  return rows.length ? { email: rows[0].email, code } : null;
};

export const findInvitation = async (code) => {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{32}$/.test(code)) {
    return null;
  }

  const result = await db.query(
    `SELECT email FROM accounts
     WHERE setup_code_hash = $1 AND setup_expires_at > NOW()
       AND is_active AND password_hash IS NULL`,
    [hashCode(code)]
  );
  return result.rows[0] ?? null;
};

// Password validation and hashing adapted from CSE 340, User Registration.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/registration.js
const validatePassword = (password) => {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    !/[0-9]/.test(password) ||
    !/[!@#$%^&*]/.test(password)
  ) {
    throw new PasswordValidationError('Use at least 8 characters, a number, and a symbol from !@#$%^&*.');
  }

  // bcrypt only uses the first 72 bytes.
  if (Buffer.byteLength(password) > BCRYPT_MAX_BYTES) {
    throw new PasswordValidationError(`Password must be ${BCRYPT_MAX_BYTES} bytes or fewer.`);
  }
};

export const setInitialPassword = async (code, password) => {
  validatePassword(password);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  // Clear the code to prevent reuse.
  const result = await db.query(
    `UPDATE accounts
     SET password_hash = $1, setup_code_hash = NULL, setup_expires_at = NULL
     WHERE setup_code_hash = $2 AND setup_expires_at > NOW()
       AND is_active AND password_hash IS NULL`,
    [passwordHash, hashCode(code)]
  );

  return result.rowCount === 1;
};

// Adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/models/forms/login.js
export const authenticateAccount = async (email, password) => {
  if (typeof email !== 'string' || typeof password !== 'string') return null;
  if (Buffer.byteLength(password) > BCRYPT_MAX_BYTES) return null;

  const result = await db.query(
    `SELECT account_id, role, password_hash
     FROM accounts
     WHERE lower(btrim(email)) = lower(btrim($1))
       AND is_active AND password_hash IS NOT NULL`,
    [email]
  );

  const account = result.rows[0];
  if (!account) {
    // A quick rejection could reveal which emails are registered.
    await bcrypt.hash(password, BCRYPT_ROUNDS);
    return null;
  }

  const matches = await bcrypt.compare(password, account.password_hash);
  if (!matches) return null;

  return { account_id: account.account_id, role: account.role };
};

export const getActiveAccount = async (accountId) => {
  const result = await db.query(
    `SELECT account_id, first_name, email, role FROM accounts
     WHERE account_id = $1 AND is_active AND password_hash IS NOT NULL`,
    [accountId]
  );
  return result.rows[0] ?? null;
};
