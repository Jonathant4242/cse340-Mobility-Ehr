import db from '../db.js';
import { withActiveAdmin } from '../accounts/management.js';

export const getAllResources = async () => {
  const { rows } = await db.query(`
    SELECT slug, title, description, guide_version
    FROM patient_resources
    ORDER BY slug
  `);

  return rows;
};

export const getResourceBySlug = async (slug) => {
  const { rows } = await db.query(
    `SELECT slug, title, description
     FROM patient_resources
     WHERE slug = $1`,
    [slug]
  );

  return rows[0] ?? null;
};

const saveGuideChange = (adminId, sql, values) => {
  return withActiveAdmin(adminId, async client => {
    const result = await client.query(sql, values);
    return result.rowCount === 1;
  });
};

// Guide insert adapted from CSE 340, Building Your First Form: Contact Us.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/models/forms/contact.js
export const createResource = (adminId, slug, title, description) => {
  return saveGuideChange(
    adminId,
    `INSERT INTO patient_resources (slug, title, description)
     VALUES ($1, $2, $3) ON CONFLICT (slug) DO NOTHING`,
    [slug, title, description]
  );
};

// DEFAULT gives each edit a new version so older forms can't overwrite it.
export const updateResource = (adminId, slug, title, description, guideVersion) => {
  return saveGuideChange(
    adminId,
    `UPDATE patient_resources
     SET title = $2, description = $3, guide_version = DEFAULT
     WHERE slug = $1 AND guide_version = $4`,
    [slug, title, description, guideVersion]
  );
};

export const deleteResource = (adminId, slug, guideVersion) => {
  return saveGuideChange(
    adminId,
    'DELETE FROM patient_resources WHERE slug = $1 AND guide_version = $2',
    [slug, guideVersion]
  );
};
