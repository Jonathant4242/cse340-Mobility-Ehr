import db from '../db.js';

export const getAllResources = async () => {
  const result = await db.query(`
    SELECT slug, title, description
    FROM patient_resources
    ORDER BY slug
  `);

  return Object.fromEntries(
    result.rows.map((resource) => [resource.slug, resource])
  );
};

export const getResourceBySlug = async (slug) => {
  const result = await db.query(
    `SELECT slug, title, description
     FROM patient_resources
     WHERE slug = $1`,
    [slug]
  );

  return result.rows[0] ?? null;
};