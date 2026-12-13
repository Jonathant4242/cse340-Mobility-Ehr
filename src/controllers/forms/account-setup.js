import {
  findInvitation,
  setInitialPassword,
  PasswordValidationError,
} from '../../models/accounts/authentication.js';

const invalidCode = 'This code is invalid or expired. Ask the clinic for a new code.';

const renderSetup = (res, invitation = null, error = null) => {
  res.status(error ? 400 : 200).render('forms/account-setup/form', {
    title: 'Set up your account',
    invitation,
    error,
  });
};

export const accountSetupPage = (req, res) => {
  renderSetup(res, res.locals.invitation);
};

// Setup codes can expire between steps.
export const checkInvitation = async (req, res, next) => {
  const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
  const account = await findInvitation(code);
  if (!account) return renderSetup(res, null, invalidCode);

  res.locals.invitation = { email: account.email, code };
  next();
};

// Password confirmation adapted from CSE 340 registration.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/registration.js
export const savePassword = async (req, res) => {
  const { invitation } = res.locals;
  const { password, passwordConfirm } = req.body;
  if (password !== passwordConfirm) {
    return renderSetup(res, invitation, 'The passwords must match.');
  }

  try {
    const saved = await setInitialPassword(invitation.code, password);
    if (!saved) return renderSetup(res, null, invalidCode);
  } catch (error) {
    if (!(error instanceof PasswordValidationError)) throw error;
    return renderSetup(res, invitation, error.message);
  }

  req.session.passwordSaved = true;
  res.redirect(303, '/login');
};
