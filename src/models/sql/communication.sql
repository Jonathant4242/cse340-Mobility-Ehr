-- Run after patient-care.sql. Patients can request a callback without an episode.
CREATE TABLE IF NOT EXISTS communication_requests (
    request_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients (patient_id) ON DELETE RESTRICT,
    -- Staff can submit a request on a patient's behalf.
    submitted_by INTEGER NOT NULL REFERENCES accounts (account_id) ON DELETE RESTRICT,
    request_type TEXT NOT NULL CHECK (request_type IN ('Callback', 'Follow-up')),
    preferred_therapist_id INTEGER REFERENCES therapists (therapist_id) ON DELETE RESTRICT,
    assigned_to INTEGER REFERENCES accounts (account_id) ON DELETE RESTRICT,

    -- Clearing the message preserves the callback and its history.
    message TEXT CHECK (message ~ '[^[:space:]]'),
    response TEXT CHECK (response ~ '[^[:space:]]'),
    responded_by INTEGER REFERENCES accounts (account_id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'Submitted'
        CHECK (status IN ('Submitted', 'Assigned', 'Completed')),
    is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATE NOT NULL DEFAULT CURRENT_DATE,

    CHECK ((response IS NULL) = (responded_by IS NULL)),
    CHECK (
        (status = 'Submitted' AND assigned_to IS NULL) OR
        (status IN ('Assigned', 'Completed') AND assigned_to IS NOT NULL)
    )
);

-- Patients can change a message while staff have the reply form open.
ALTER TABLE communication_requests
    ADD COLUMN IF NOT EXISTS message_version INTEGER NOT NULL DEFAULT 1 CHECK (message_version > 0);

CREATE INDEX IF NOT EXISTS communication_requests_patient_idx
    ON communication_requests (patient_id);

CREATE INDEX IF NOT EXISTS communication_requests_assigned_to_idx
    ON communication_requests (assigned_to);

CREATE TABLE IF NOT EXISTS request_status_history (
    history_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    request_id INTEGER NOT NULL REFERENCES communication_requests (request_id) ON DELETE RESTRICT,
    status TEXT NOT NULL CHECK (status IN ('Submitted', 'Assigned', 'Completed')),
    changed_by INTEGER NOT NULL REFERENCES accounts (account_id) ON DELETE RESTRICT,
    -- Keep earlier assignments when the front desk reassigns a request.
    assigned_to INTEGER REFERENCES accounts (account_id) ON DELETE RESTRICT,
    changed_at DATE NOT NULL DEFAULT CURRENT_DATE,

    CHECK (
        (status = 'Submitted' AND assigned_to IS NULL) OR
        (status IN ('Assigned', 'Completed') AND assigned_to IS NOT NULL)
    )
);

-- Use history_id to order changes made on the same day.
CREATE INDEX IF NOT EXISTS request_status_history_request_idx
    ON request_status_history (request_id, history_id);
