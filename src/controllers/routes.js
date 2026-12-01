import { Router } from 'express';
import { homePage, aboutPage, accountSetupPage, adminIntakePage } from './index.js';
import { resourceListPage, resourceDetailPage } from './resources/resources.js';

const router = Router();



router.get('/', homePage);

router.get('/about', aboutPage);

router.get('/resources', resourceListPage);

router.get('/resources/:slug', resourceDetailPage);

router.get('/account-setup', accountSetupPage);

router.get('/admin/intake', adminIntakePage);

export default router;

