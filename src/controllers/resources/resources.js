import {
  getAllResources,
  getResourceBySlug,
  createResource,
  updateResource,
  deleteResource,
} from '../../models/resources/resources.js';
import { httpError } from '../../middleware/global.js';
import { cleanText, readPositiveInteger } from '../forms/fields.js';

export const resourceListPage = async (req, res) => {
  const patientResources = await getAllResources();

  res.render('resources/resources', {
    title: 'Patient Resources',
    patientResources,
  });
};

export const resourceDetailPage = async (req, res, next) => {
  const resource = await getResourceBySlug(req.params.slug);

  if (!resource) {
    return next();
  }

  res.render('resources/resource-detail', {
    title: resource.title,
    resource,
  });
};

const showGuides = async (req, res, { form, error, status = 400 } = {}) => {
  const guides = await getAllResources();
  const { slug } = req.params;
  const selected = guides.find(guide => guide.slug === slug);
  if (slug && !selected) throw httpError(404, 'Guide not found');

  const notice = req.session.guideNotice;
  delete req.session.guideNotice;
  res.status(error ? status : 200).render('admin/resources', {
    title: 'Manage patient guides',
    guides,
    editing: Boolean(selected),
    form: form ?? selected ?? {},
    error,
    notice,
  });
};

export const manageResources = (req, res) => showGuides(req, res);

const guideConflict = (req, res) => showGuides(req, res, {
  status: 409,
  error: 'This guide changed after you opened it. Review the latest version below before trying again.',
});

// Form handling adapted from CSE 340, Building Your First Form: Contact Us.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/contact.js
export const saveGuide = async (req, res) => {
  const slug = req.params.slug || cleanText(req.body.slug);
  const title = cleanText(req.body.title);
  const description = cleanText(req.body.description);
  const guideVersion = req.params.slug ? readPositiveInteger(req.body.guideVersion) : null;
  const form = { slug, title, description, guide_version: guideVersion };
  const showError = error => showGuides(req, res, { form, error });

  if (slug.length > 250 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return showError('Use lowercase letters, numbers and single hyphens for the link.');
  }
  if (!title || title.length > 200 || !description) {
    return showError('Enter a title of up to 200 characters and the guide text.');
  }

  const adminId = res.locals.user.account_id;
  const saved = req.params.slug
    ? await updateResource(adminId, slug, title, description, guideVersion)
    : await createResource(adminId, slug, title, description);
  if (saved === null) throw httpError(403, 'Admin access required');
  if (!saved) {
    if (req.params.slug) return guideConflict(req, res);
    return showError('That link is already in use. Choose a different one.');
  }
  req.session.guideNotice = req.params.slug ? 'Guide updated.' : 'Guide published.';
  res.redirect(303, '/admin/resources');
};

export const removeGuide = async (req, res) => {
  if (req.body.confirm !== 'yes') throw httpError(400, 'Confirm deletion');
  const guideVersion = readPositiveInteger(req.body.guideVersion);
  const removed = await deleteResource(res.locals.user.account_id, req.params.slug, guideVersion);
  if (removed === null) throw httpError(403, 'Admin access required');
  if (!removed) return guideConflict(req, res);
  req.session.guideNotice = 'Guide deleted.';
  res.redirect(303, '/admin/resources');
};
