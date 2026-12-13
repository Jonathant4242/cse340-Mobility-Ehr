import { Router } from 'express';
import { homePage, aboutPage, adminIntakePage } from './index.js';
import { resourceListPage, resourceDetailPage } from './resources/resources.js';
import { loginPage, processLogin, processLogout, dashboardPage } from './forms/login.js';
import { accountSetupPage, checkInvitation, savePassword } from './forms/account-setup.js';
import {
  formToken,
  verifyForm,
  limitAttempts,
  requireGuest,
  requireLogin,
  requireAdmin,
} from '../middleware/auth.js';

const router = Router();
const guestFormChecks = [verifyForm, limitAttempts, requireGuest];

router.get('/', homePage);
router.get('/about', aboutPage);
router.get('/resources', resourceListPage);
router.get('/resources/:slug', resourceDetailPage);

// Login and protected routes adapted from CSE 340.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/routes.js
router.get('/login', requireGuest, formToken, loginPage);
router.post('/login', guestFormChecks, processLogin);
router.post('/logout', requireLogin, verifyForm, processLogout);

router.get('/account-setup', requireGuest, formToken, accountSetupPage);
router.post('/account-setup/verify', guestFormChecks, checkInvitation, accountSetupPage);
router.post('/account-setup', guestFormChecks, checkInvitation, savePassword);

router.get('/dashboard', requireLogin, dashboardPage);
router.get('/admin/intake', requireLogin, requireAdmin, adminIntakePage);

export default router;

