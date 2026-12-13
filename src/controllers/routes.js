import { Router } from 'express';
import { homePage, aboutPage, adminIntakePage } from './index.js';
import * as resources from './resources/resources.js';
import * as accounts from './admin/accounts.js';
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
const adminPageChecks = [requireLogin, requireAdmin];
const adminFormChecks = [...accountFormChecks, requireAdmin];

router.get('/', homePage);
router.get('/about', aboutPage);
router.get('/resources', resources.resourceListPage);
router.get('/resources/:slug', resources.resourceDetailPage);

router.get('/login', requireGuest, formToken, loginPage);
router.post('/login', guestFormChecks, processLogin);
router.post('/logout', accountFormChecks, processLogout);

router.get('/account-setup', requireGuest, formToken, accountSetupPage);
router.post('/account-setup/verify', guestFormChecks, checkInvitation, accountSetupPage);
router.post('/account-setup', guestFormChecks, checkInvitation, savePassword);

// Protected routes adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/routes.js
router.get('/dashboard', requireLogin, communication.dashboardPage);
router.get('/admin/intake', adminPageChecks, adminIntakePage);

router.get('/admin/accounts', adminPageChecks, accounts.accountsPage);
router.post('/admin/accounts', adminFormChecks, accounts.createAccount);
router.post('/admin/accounts/:accountId/invite', adminFormChecks, accounts.issueCode);
router.post('/admin/accounts/:accountId/status', adminFormChecks, accounts.changeStatus);
router.post('/admin/accounts/:accountId/role', adminFormChecks, accounts.changeRole);

router.get('/admin/resources', adminPageChecks, resources.manageResources);
router.get('/admin/resources/:slug/edit', adminPageChecks, resources.manageResources);
router.post('/admin/resources', adminFormChecks, resources.saveGuide);
router.post('/admin/resources/:slug/edit', adminFormChecks, resources.saveGuide);
router.post('/admin/resources/:slug/delete', adminFormChecks, resources.removeGuide);

router.get('/communication', requireLogin, communication.listRequests);
router.get('/communication/:requestId/history', adminPageChecks, communication.requestHistory);
router.get('/communication/:requestId/status', requireLogin, communication.callbackHistory);
router.post('/communication', accountFormChecks, communication.submitRequest);
router.post('/communication/:requestId/edit', accountFormChecks, communication.editMessage);
router.post('/communication/:requestId/remove', accountFormChecks, communication.removeMessage);
router.post('/communication/:requestId/respond', accountFormChecks, communication.respond);
router.post('/communication/:requestId/assign', adminFormChecks, communication.assignRequest);
router.post('/communication/:requestId/complete', adminFormChecks, communication.completeRequest);
router.post('/communication/:requestId/flag', adminFormChecks, communication.flagMessage);

export default router;

