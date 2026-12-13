import db, { inTransaction } from '../db.js';
import { lockAccounts, lockManagedAccount, withActiveAdmin } from '../accounts/management.js';

// Staff need a working login before they can receive requests.
const eligibleStaff = `a.is_active AND a.password_hash IS NOT NULL AND (
  a.role = 'admin' OR (a.role = 'therapist' AND EXISTS (
    SELECT 1 FROM therapists t WHERE t.therapist_id = a.account_id
  ))
)`;
const eligibleStaffIds = `SELECT a.account_id FROM accounts a WHERE ${eligibleStaff}`;

export const getRequestOptions = async (user) => {
  const { rows } = await db.query(
    `SELECT a.account_id, a.first_name || ' ' || a.last_name AS name, a.role
     FROM accounts a
     LEFT JOIN patients p ON p.patient_id = a.account_id
     WHERE (a.is_active AND p.patient_id IS NOT NULL AND $2 IN (${eligibleStaffIds}))
        OR (${eligibleStaff} AND (a.role = 'therapist' OR $1 = 'admin'))
     ORDER BY a.last_name, a.first_name, a.account_id`,
    [user.role, user.account_id]
  );

  return {
    patients: rows.filter(person => person.role === 'patient'),
    therapists: rows.filter(person => person.role === 'therapist'),
    staff: rows.filter(person => person.role === 'admin' || person.role === 'therapist'),
  };
};

// Request list adapted from CSE 340, Building Your First Form: Contact Us.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/models/forms/contact.js
export const getRequests = async (user) => {
  const { rows } = await db.query(
    `SELECT r.request_id, r.patient_id, r.submitted_by, r.request_type,
            r.preferred_therapist_id, r.assigned_to, r.status, r.created_at::text AS created_at,
            r.message, r.message_version, r.response, r.responded_by, r.is_flagged,
            p.first_name || ' ' || p.last_name AS patient_name,
            author.first_name || ' ' || author.last_name AS submitted_by_name,
            preferred.first_name || ' ' || preferred.last_name AS preferred_name,
            staff.first_name || ' ' || staff.last_name AS assigned_name,
            responder.first_name || ' ' || responder.last_name AS responded_by_name
     FROM communication_requests r
     JOIN accounts p ON p.account_id = r.patient_id
     JOIN accounts author ON author.account_id = r.submitted_by
     LEFT JOIN accounts preferred ON preferred.account_id = r.preferred_therapist_id
     LEFT JOIN accounts staff ON staff.account_id = r.assigned_to
     LEFT JOIN accounts responder ON responder.account_id = r.responded_by
     WHERE $1 = 'admin'
        OR ($1 = 'patient' AND r.patient_id = $2 AND r.request_type = 'Callback')
        OR ($1 = 'therapist' AND (r.submitted_by = $2 OR r.assigned_to = $2))
     ORDER BY r.request_id DESC`,
    [user.role, user.account_id]
  );

  // Only admins can see flags, including in the JSON response.
  if (user.role !== 'admin') {
    for (const request of rows) delete request.is_flagged;
  }
  return rows;
};

export const getRequestHistory = async (requestId) => {
  const { rows } = await db.query(
    `SELECT h.status, h.changed_at::text AS changed_at, h.changed_by, h.assigned_to,
            actor.first_name || ' ' || actor.last_name AS changed_by_name,
            staff.first_name || ' ' || staff.last_name AS assigned_name
     FROM request_status_history h
     JOIN accounts actor ON actor.account_id = h.changed_by
     LEFT JOIN accounts staff ON staff.account_id = h.assigned_to
     WHERE h.request_id = $1
     ORDER BY h.history_id`,
    [requestId]
  );
  return rows;
};

// Patients see status changes without staff names.
export const getCallbackHistory = async (requestId, patientId) => {
  const { rows } = await db.query(
    `SELECT h.status, h.changed_at::text AS changed_at
     FROM request_status_history h
     JOIN communication_requests r ON r.request_id = h.request_id
     WHERE r.request_id = $1 AND r.patient_id = $2 AND r.request_type = 'Callback'
     ORDER BY h.history_id`,
    [requestId, patientId]
  );
  return rows;
};

// Save each status change and its history together so they stay in sync.
const saveWithHistory = async (client, changedBy, sql, values) => {
  const { rows } = await client.query(sql, values);
  const request = rows[0];
  if (!request) return null;

  await client.query(
    `INSERT INTO request_status_history (request_id, status, changed_by, assigned_to)
     VALUES ($1, $2, $3, $4)`,
    [request.request_id, request.status, changedBy, request.assigned_to]
  );
  return request;
};

// An admin may have changed the user's access while the form was open.
const lockRequestAccounts = async (client, user, patientId = null, preferredTherapistId = null) => {
  const accounts = await lockAccounts(client, user.account_id, patientId, preferredTherapistId);
  const actor = accounts.find(account => account.account_id === user.account_id);
  return actor?.is_active && actor.role === user.role;
};

export const createRequest = (user, { patientId, requestType, preferredTherapistId, message }) => {
  return inTransaction(async client => {
    const canSubmit = await lockRequestAccounts(client, user, patientId, preferredTherapistId);
    if (!canSubmit) return null;

    return saveWithHistory(
      client,
      user.account_id,
      `INSERT INTO communication_requests
         (patient_id, submitted_by, request_type, preferred_therapist_id, message)
       SELECT p.patient_id, $2, $3, $4, $5
       FROM patients p
       JOIN accounts patient ON patient.account_id = p.patient_id
       WHERE p.patient_id = $1 AND patient.is_active
         AND (($2 = p.patient_id AND $3 = 'Callback') OR EXISTS (
           SELECT 1 FROM accounts a
           WHERE a.account_id = $2 AND ${eligibleStaff}
             AND (a.role = 'admin' OR $3 = 'Follow-up')
         ))
         AND ($4::integer IS NULL OR EXISTS (
           SELECT 1 FROM accounts a
           WHERE a.account_id = $4 AND a.role = 'therapist' AND ${eligibleStaff}
         ))
       RETURNING request_id, status, assigned_to`,
      [patientId, user.account_id, requestType, preferredTherapistId, message]
    );
  });
};

export const assignRequest = (user, requestId, assignedTo) => {
  return inTransaction(async client => {
    const account = await lockManagedAccount(client, user.account_id, assignedTo);
    if (!account) return null;

    // The assignee's role may have changed while we waited for the lock.
    return saveWithHistory(
      client,
      user.account_id,
      `UPDATE communication_requests
       SET assigned_to = $2, status = 'Assigned'
       WHERE request_id = $1 AND status IN ('Submitted', 'Assigned')
         AND response IS NULL
         AND assigned_to IS DISTINCT FROM $2
         AND $2 IN (${eligibleStaffIds})
       RETURNING request_id, status, assigned_to`,
      [requestId, assignedTo]
    );
  });
};

export const completeRequest = (user, requestId) => {
  return inTransaction(async client => {
    const canComplete = user.role === 'admin' && await lockRequestAccounts(client, user);
    if (!canComplete) return null;

    return saveWithHistory(
      client,
      user.account_id,
      `UPDATE communication_requests
       SET status = 'Completed'
       WHERE request_id = $1 AND status = 'Assigned' AND response IS NOT NULL
       RETURNING request_id, status, assigned_to`,
      [requestId]
    );
  });
};

// Patients can edit only the callbacks they wrote.
export const updateMessage = async (user, requestId, message) => {
  const result = await db.query(
    `UPDATE communication_requests
     SET message = $3, message_version = message_version + 1
     WHERE request_id = $1 AND submitted_by = $2 AND patient_id = $2
       AND request_type = 'Callback' AND status <> 'Completed'
       AND response IS NULL`,
    [requestId, user.account_id, message]
  );
  return result.rowCount === 1;
};

// Save the reply only if staff saw the current message.
export const addResponse = (user, requestId, response, messageVersion) => {
  return inTransaction(async client => {
    const canReply = await lockRequestAccounts(client, user);
    if (!canReply) return false;

    const result = await client.query(
      `UPDATE communication_requests SET response = $2, responded_by = $3
       WHERE request_id = $1 AND status = 'Assigned' AND response IS NULL
         AND message_version = $5
         AND ($4 = 'admin' OR assigned_to = $3)
         AND $3 IN (${eligibleStaffIds})`,
      [requestId, response, user.account_id, user.role, messageVersion]
    );
    return result.rowCount === 1;
  });
};

export const flagMessage = (adminId, requestId, isFlagged) => {
  return withActiveAdmin(adminId, async client => {
    const result = await client.query(
      'UPDATE communication_requests SET is_flagged = $2 WHERE request_id = $1',
      [requestId, isFlagged]
    );
    return result.rowCount === 1;
  });
};
