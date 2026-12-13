import { authenticateAccount } from '../../models/accounts/authentication.js';
import { endSession } from '../../middleware/auth.js';

// Only these demo passwords are meant to be public.
const demoAccounts = [
  { role: 'Patient', email: 'alex@example.com', password: process.env.DEMO_PATIENT_PASSWORD },
  { role: 'PT', email: 'sam@example.com', password: process.env.DEMO_PT_PASSWORD },
  { role: 'Admin', email: 'dani@example.com', password: process.env.DEMO_ADMIN_PASSWORD },
].filter(account => account.password?.trim());

const renderLogin = (res, { email = '', error = null, passwordSaved = false }) => {
  res.status(error ? 401 : 200).render('forms/login/form', {
    title: 'Log in',
    email,
    error,
    passwordSaved,
    demoAccounts,
  });
};

// Login adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/login.js
export const loginPage = (req, res) => {
  const passwordSaved = req.session.passwordSaved;
  delete req.session.passwordSaved;
  renderLogin(res, { passwordSaved });
};

export const processLogin = async (req, res, next) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim() : '';
  const account = await authenticateAccount(email, req.body.password);
  if (!account) {
    return renderLogin(res, {
      email,
      error: 'Check your email and password and try again.',
    });
  }

  req.session.regenerate(error => {
    if (error) return next(error);

    req.session.accountId = account.account_id;
    // Only the first save after login can create a signed-in session.
    req.session.newLogin = true;
    req.session.save(saveError => {
      if (saveError) return next(saveError);
      res.redirect(303, '/dashboard');
    });
  });
};

export const processLogout = (req, res, next) => {
  endSession(req, res, next, '/');
};
