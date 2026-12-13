-- Mobility EHR database plan
-- Keep one patient profile across episodes, with separate intake and care history.
-- Let the front desk record an intake before assigning a therapist.
-- Link future care notes, home logs and symptom journals to their author and episode.

-- The clinic shares these guides. Each slug keeps the public link stable after edits.
CREATE TABLE IF NOT EXISTS patient_resources (
    slug VARCHAR(250) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL
);

-- An old form must not delete a new guide that reuses the same link.
ALTER TABLE patient_resources
    ADD COLUMN IF NOT EXISTS guide_version INTEGER GENERATED ALWAYS AS IDENTITY;

-- Keep the clinic's edits when this file runs again.
INSERT INTO patient_resources (slug, title, description)
VALUES
    (
        'first-visit',
        'Preparing for your first visit',
        'Write down what brings you to therapy and any questions you want to ask.'
    ),
    (
        'home-program-log',
        'Your home program after your visit',
        'Once your therapist assigns your home program, use a log to track the exercises you complete and any questions for your next visit.'
    )
ON CONFLICT (slug) DO NOTHING;
