import { Router } from 'express';
import { homePage, aboutPage, adminIntakePage } from './index.js';
import { resourceListPage, resourceDetailPage } from './resources/resources.js';
import * as communication from './communication/communication.js';
import { loginPage, processLogin, processLogout } from './forms/login.js';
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
const accountFormChecks = [requireLogin, verifyForm];
const adminFormChecks = [...accountFormChecks, requireAdmin];

router.get('/', homePage);
router.get('/about', aboutPage);
router.get('/resources', resourceListPage);
router.get('/resources/:slug', resourceDetailPage);

router.get('/login', requireGuest, formToken, loginPage);
router.post('/login', guestFormChecks, processLogin);
router.post('/logout', accountFormChecks, processLogout);

router.get('/account-setup', requireGuest, formToken, accountSetupPage);
router.post('/account-setup/verify', guestFormChecks, checkInvitation, accountSetupPage);
router.post('/account-setup', guestFormChecks, checkInvitation, savePassword);

// Protected routes adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/routes.js
router.get('/dashboard', requireLogin, communication.dashboardPage);
router.get('/admin/intake', requireLogin, requireAdmin, adminIntakePage);

router.get('/communication', requireLogin, communication.listRequests);
router.get('/communication/:requestId/history', requireLogin, requireAdmin, communication.requestHistory);
router.post('/communication', accountFormChecks, communication.submitRequest);
router.post('/communication/:requestId/edit', accountFormChecks, communication.editMessage);
router.post('/communication/:requestId/remove', accountFormChecks, communication.removeMessage);
router.post('/communication/:requestId/respond', accountFormChecks, communication.respond);
router.post('/communication/:requestId/assign', adminFormChecks, communication.assignRequest);
router.post('/communication/:requestId/complete', adminFormChecks, communication.completeRequest);
router.post('/communication/:requestId/flag', adminFormChecks, communication.flagMessage);

export default router;

