/*
 * Mobility EHR database plan
 *
 * Each patient should have one profile, even if they return to the clinic
 * for a different concern. Each episode of care belongs to that profile
 * and keeps its own intake requests, therapists, notes, and status history.
 *
 * The front desk should be able to record an intake before an evaluating
 * therapist is assigned. Staff need to see which requests are still unassigned
 * and find the patient's full history when they return.
 *
 * Therapists document care and review proposed updates. Patients manage
 * their own home-program logs and symptom journals. Each entry should
 * identify who wrote it and which episode it belongs to.
 *
 * Patient education guides are shared across the clinic. Each guide has
 * a unique slug so admins can update its content while keeping the same URL.
 */


CREATE TABLE IF NOT EXISTS patient_resources (
    slug VARCHAR(250) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL
);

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
