import { getAllResources, getResourceBySlug } from '../../models/resources/resources.js';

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