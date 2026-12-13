import db from '../db.js';

export const getRequestOptions = async (user) => {
  const { rows } = await db.query(
    `SELECT a.account_id, a.first_name || ' ' || a.last_name AS name, a.role
     FROM accounts a
     LEFT JOIN patients p ON p.patient_id = a.account_id
     LEFT JOIN therapists t ON t.therapist_id = a.account_id
     WHERE a.is_active AND (
       t.therapist_id IS NOT NULL
       OR ($1 IN ('admin', 'therapist') AND p.patient_id IS NOT NULL)
       OR ($1 = 'admin' AND a.role = 'admin')
     )
     ORDER BY a.last_name, a.first_name, a.account_id`,
    [user.role]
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

  // Keep admin flags private in both the dashboard and the JSON response.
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

// Save each status change with its history so the two tables agree.
const saveWithHistory = async (changedBy, sql, values) => {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(sql, values);
    const request = result.rows[0];
    if (!request) {
      await client.query('ROLLBACK');
      return null;
    }

    await client.query(
      `INSERT INTO request_status_history (request_id, status, changed_by, assigned_to)
       VALUES ($1, $2, $3, $4)`,
      [request.request_id, request.status, changedBy, request.assigned_to]
    );
    await client.query('COMMIT');
    return request;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const createRequest = (user, { patientId, requestType, preferredTherapistId, message }) => {
  return saveWithHistory(
    user.account_id,
    `INSERT INTO communication_requests
       (patient_id, submitted_by, request_type, preferred_therapist_id, message)
     SELECT p.patient_id, $2, $3, $4, $5
     FROM patients p
     JOIN accounts a ON a.account_id = p.patient_id
     WHERE p.patient_id = $1 AND a.is_active
       AND ($4::integer IS NULL OR EXISTS (
         SELECT 1 FROM therapists t
         JOIN accounts staff ON staff.account_id = t.therapist_id
         WHERE t.therapist_id = $4 AND staff.is_active
       ))
     RETURNING request_id, status, assigned_to`,
    [patientId, user.account_id, requestType, preferredTherapistId, message]
  );
};

// A reply locks both the original question and the assignment.
export const assignRequest = (user, requestId, assignedTo) => {
  return saveWithHistory(
    user.account_id,
    `UPDATE communication_requests
     SET assigned_to = $2, status = 'Assigned'
     WHERE request_id = $1 AND status IN ('Submitted', 'Assigned')
       AND response IS NULL
       AND assigned_to IS DISTINCT FROM $2
       AND EXISTS (
         SELECT 1 FROM accounts a
         LEFT JOIN therapists t ON t.therapist_id = a.account_id
         WHERE a.account_id = $2 AND a.is_active
           AND (a.role = 'admin' OR (a.role = 'therapist' AND t.therapist_id IS NOT NULL))
       )
     RETURNING request_id, status, assigned_to`,
    [requestId, assignedTo]
  );
};

export const completeRequest = (user, requestId) => {
  return saveWithHistory(
    user.account_id,
    `UPDATE communication_requests
     SET status = 'Completed'
     WHERE request_id = $1 AND status = 'Assigned' AND response IS NOT NULL
     RETURNING request_id, status, assigned_to`,
    [requestId]
  );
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
export const addResponse = async (user, requestId, response, messageVersion) => {
  const result = await db.query(
    `UPDATE communication_requests SET response = $2, responded_by = $3
     WHERE request_id = $1 AND status = 'Assigned' AND response IS NULL
       AND message_version = $5
       AND ($4 = 'admin' OR ($4 = 'therapist' AND assigned_to = $3))`,
    [requestId, response, user.account_id, user.role, messageVersion]
  );
  return result.rowCount === 1;
};

export const flagMessage = async (requestId, isFlagged) => {
  const result = await db.query(
    `UPDATE communication_requests SET is_flagged = $2
     WHERE request_id = $1`,
    [requestId, isFlagged]
  );
  return result.rowCount === 1;
};
