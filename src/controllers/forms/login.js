import { authenticateAccount } from '../../models/accounts/authentication.js';
import { endSession } from '../../middleware/auth.js';

// Login and dashboard adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/login.js
export const loginPage = (req, res) => {
  const passwordSaved = req.session.passwordSaved;
  delete req.session.passwordSaved;
  res.render('forms/login/form', {
    title: 'Log in',
    email: '',
    error: null,
    passwordSaved,
  });
};

export const processLogin = async (req, res, next) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim() : '';
  const account = await authenticateAccount(email, req.body.password);
  if (!account) {
    return res.status(401).render('forms/login/form', {
      title: 'Log in',
      email,
      passwordSaved: false,
      error: 'Check your email and password and try again.',
    });
  }

  req.session.regenerate(error => {
    if (error) return next(error);

    req.session.accountId = account.account_id;
    req.session.save(saveError => {
      if (saveError) return next(saveError);
      res.redirect(303, '/dashboard');
    });
  });
};

export const processLogout = (req, res, next) => {
  endSession(req, res, next, '/');
};

export const dashboardPage = (req, res) => {
  res.render('dashboard', { title: 'My account' });
};
