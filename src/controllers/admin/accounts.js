import * as accounts from '../../models/accounts/management.js';
import { issueInvitation } from '../../models/accounts/authentication.js';
import { httpError } from '../../middleware/global.js';
import { cleanText, readPositiveInteger } from '../forms/fields.js';

const roles = ['patient', 'therapist', 'admin'];

// Account form and list adapted from CSE 340, User Registration.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/registration.js
const showAccounts = async (req, res, { error, form = {}, invitation } = {}) => {
  const notice = req.session.accountNotice;
  delete req.session.accountNotice;
  res.status(error ? 400 : 200).render('admin/accounts', {
    title: 'Manage accounts',
    accounts: await accounts.getAccounts(),
    roles,
    form,
    error,
    notice,
    invitation,
  });
};

export const accountsPage = (req, res) => showAccounts(req, res);

export const createAccount = async (req, res) => {
  const form = {
    firstName: cleanText(req.body.firstName),
    lastName: cleanText(req.body.lastName),
    email: cleanText(req.body.email),
    role: req.body.role,
  };
  const showError = error => showAccounts(req, res, { form, error });

  if (!form.firstName || !form.lastName || !roles.includes(form.role)) {
    return showError('Enter both names and choose a role.');
  }
  if (form.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    return showError('Enter a valid email address of up to 254 characters.');
  }

  const saved = await accounts.createAccount(res.locals.user.account_id, form);
  if (saved === null) throw httpError(403, 'Admin access required');
  if (!saved) return showError('That email is already in use. Check archived accounts too.');

  req.session.accountNotice = `Created ${form.email}. Issue a setup code below so they can sign in.`;
  res.redirect(303, '/admin/accounts');
};

export const issueCode = async (req, res) => {
  const accountId = readPositiveInteger(req.params.accountId);
  const invitation = await issueInvitation(accountId);
  if (!invitation) {
    return showAccounts(req, res, { error: 'Only active accounts without a password need a setup code.' });
  }
  return showAccounts(req, res, { invitation });
};

const saveAccess = async (req, res, change, notice) => {
  const accountId = readPositiveInteger(req.params.accountId);
  const adminId = res.locals.user.account_id;
  if (accountId === adminId) throw httpError(403, 'You cannot change your own access');

  const saved = await accounts.updateAccess(adminId, accountId, change);
  if (!saved) {
    return showAccounts(req, res, {
      error: 'Access unchanged. Review the current role, status and linked records below before trying again.',
    });
  }
  req.session.accountNotice = notice;
  res.redirect(303, '/admin/accounts');
};

export const changeRole = (req, res) => {
  const { role, originalRole } = req.body;
  if (!roles.includes(role)) throw httpError(400, 'Invalid role');
  return saveAccess(req, res, { role, originalRole }, 'Role updated. The user must sign in again.');
};

export const changeStatus = (req, res) => {
  const { action } = req.body;
  if (!['archive', 'reactivate'].includes(action)) throw httpError(400, 'Invalid account action');
  const active = action === 'reactivate';
  return saveAccess(req, res, { active }, active ? 'Account reactivated.' : 'Account archived.');
};
