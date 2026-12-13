-- Closing an episode doesn't disable the account.
CREATE TABLE IF NOT EXISTS accounts (
    account_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    first_name TEXT NOT NULL CHECK (btrim(first_name) <> ''),
    last_name TEXT NOT NULL CHECK (btrim(last_name) <> ''),
    email TEXT NOT NULL CHECK (btrim(email) <> ''),
    role TEXT NOT NULL CHECK (role IN ('admin', 'therapist', 'patient')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (account_id, role)
);

CREATE UNIQUE INDEX IF NOT EXISTS accounts_email_unique ON accounts (lower(btrim(email)));

-- Accounts can exist before password setup.
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- Store only the hash to protect unused codes.
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS setup_code_hash TEXT UNIQUE;
-- Codes can expire during the day.
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS setup_expires_at TIMESTAMPTZ;

-- One patient profile covers all episodes.
-- Profile and account roles must match.
CREATE TABLE IF NOT EXISTS patients (
    patient_id INTEGER PRIMARY KEY,
    account_role TEXT GENERATED ALWAYS AS ('patient'::TEXT) STORED,
    FOREIGN KEY (patient_id, account_role)
        REFERENCES accounts (account_id, role) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS therapists (
    therapist_id INTEGER PRIMARY KEY,
    account_role TEXT GENERATED ALWAYS AS ('therapist'::TEXT) STORED,
    FOREIGN KEY (therapist_id, account_role)
        REFERENCES accounts (account_id, role) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS care_episodes (
    episode_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients (patient_id) ON DELETE RESTRICT,
    evaluating_therapist_id INTEGER REFERENCES therapists (therapist_id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'Intake Submitted'
        CHECK (status IN ('Intake Submitted', 'Under Review', 'Active Treatment', 'Closed')),
    created_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE INDEX IF NOT EXISTS care_episodes_patient_idx ON care_episodes (patient_id);

-- The episode identifies the patient. Keep episodes with intake records.
CREATE TABLE IF NOT EXISTS intake_requests (
    intake_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    episode_id INTEGER NOT NULL REFERENCES care_episodes (episode_id) ON DELETE RESTRICT,
    visit_type TEXT NOT NULL CHECK (visit_type IN ('evaluation', 'follow-up')),
    reason_for_visit TEXT,
    submitted_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE INDEX IF NOT EXISTS intake_requests_episode_idx ON intake_requests (episode_id);
