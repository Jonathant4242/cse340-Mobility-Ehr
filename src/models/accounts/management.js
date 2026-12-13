import db, { inTransaction } from '../db.js';

export const getActiveCounts = async () => {
  const { rows } = await db.query(
    `SELECT COUNT(p.patient_id) AS patients, COUNT(t.therapist_id) AS therapists
     FROM accounts a
     LEFT JOIN patients p ON p.patient_id = a.account_id
     LEFT JOIN therapists t ON t.therapist_id = a.account_id
     WHERE a.is_active`
  );
  return rows[0];
};

// Keep the original role on accounts with care or request history.
const hasHistory = `EXISTS (
  SELECT 1 FROM care_episodes WHERE a.account_id IN (patient_id, evaluating_therapist_id)
) OR EXISTS (
  SELECT 1 FROM communication_requests
  WHERE a.account_id IN (patient_id, submitted_by, preferred_therapist_id, assigned_to, responded_by)
) OR EXISTS (
  SELECT 1 FROM request_status_history WHERE a.account_id IN (changed_by, assigned_to)
)`;

// Account list and insert adapted from CSE 340, User Registration.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/models/forms/registration.js
export const getAccounts = async () => {
  const { rows } = await db.query(
    `SELECT a.account_id, a.first_name, a.last_name, a.email, a.role, a.is_active,
            a.password_hash IS NOT NULL AS has_password, (${hasHistory}) AS has_history
     FROM accounts a
     ORDER BY a.is_active DESC, a.last_name, a.first_name, a.account_id`
  );
  return rows;
};

const addProfile = async (client, id, role) => {
  if (role === 'patient') {
    await client.query('INSERT INTO patients (patient_id) VALUES ($1)', [id]);
  } else if (role === 'therapist') {
    await client.query('INSERT INTO therapists (therapist_id) VALUES ($1)', [id]);
  }
};

const removeUnusedProfile = async (client, account) => {
  const id = account.account_id;
  if (account.role === 'therapist') {
    // A new episode could link to this therapist while the role changes.
    await client.query('SELECT therapist_id FROM therapists WHERE therapist_id = $1 FOR UPDATE', [id]);
  }

  const { rows } = await client.query(
    `SELECT (${hasHistory}) AS has_history FROM accounts a WHERE a.account_id = $1`,
    [id]
  );
  if (rows[0].has_history) return false;

  if (account.role === 'patient') {
    await client.query('DELETE FROM patients WHERE patient_id = $1', [id]);
  } else if (account.role === 'therapist') {
    await client.query('DELETE FROM therapists WHERE therapist_id = $1', [id]);
  }
  return true;
};

export const createAccount = (adminId, { firstName, lastName, email, role }) => {
  return withActiveAdmin(adminId, async client => {
    const { rows } = await client.query(
      `INSERT INTO accounts (first_name, last_name, email, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING account_id`,
      [firstName, lastName, email, role]
    );
    if (!rows.length) return false;
    await addProfile(client, rows[0].account_id, role);
    return true;
  });
};

// Requests and role changes lock accounts in the same order to avoid deadlocks.
export const lockAccounts = async (client, actorId, accountId = null, preferredTherapistId = null) => {
  const { rows } = await client.query(
    `SELECT account_id, role, is_active FROM accounts
     WHERE account_id IN ($1, $2, $3) ORDER BY account_id FOR UPDATE`,
    [actorId, accountId, preferredTherapistId]
  );
  return rows;
};

// An admin's role can change after Express checks the route.
export const withActiveAdmin = (adminId, save) => {
  return inTransaction(async client => {
    const [admin] = await lockAccounts(client, adminId);
    if (!admin?.is_active || admin.role !== 'admin') return null;
    return save(client);
  });
};

export const lockManagedAccount = async (client, adminId, accountId) => {
  const rows = await lockAccounts(client, adminId, accountId);
  const admin = rows.find(row => row.account_id === adminId);
  if (!admin?.is_active || admin.role !== 'admin') return null;
  return rows.find(row => row.account_id === accountId);
};

export const updateAccess = (adminId, accountId, { role, originalRole, active }) => {
  return inTransaction(async client => {
    const account = await lockManagedAccount(client, adminId, accountId);
    if (!account || adminId === accountId) return false;

    if (role) {
      // Another admin may have changed the role since this form opened.
      if (!account.is_active || account.role !== originalRole || account.role === role) return false;
      const canChange = await removeUnusedProfile(client, account);
      if (!canChange) return false;
    } else if (typeof active !== 'boolean' || active === account.is_active) {
      return false;
    }

    // Old sessions and setup codes must expire when access changes.
    await client.query(
      `UPDATE accounts
       SET role = $2, is_active = $3, setup_code_hash = NULL, setup_expires_at = NULL
       WHERE account_id = $1`,
      [accountId, role ?? account.role, active ?? account.is_active]
    );
    if (role) await addProfile(client, accountId, role);
    await client.query(`DELETE FROM "session" WHERE sess->>'accountId' = $1`, [String(accountId)]);
    return true;
  });
};
