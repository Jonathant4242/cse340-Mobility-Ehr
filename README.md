# Mobility EHR | CSE 340

**[Open Mobility EHR on Render](https://cse340-mobility-ehr.onrender.com/)**

No sign-in or local setup is required.

## Check the patient guides

Select [Patient Resources](https://cse340-mobility-ehr.onrender.com/resources) and open each guide to verify that the app loads its title and description from PostgreSQL.

- [Preparing for your first visit](https://cse340-mobility-ehr.onrender.com/resources/first-visit)
- [Your home program after your visit](https://cse340-mobility-ehr.onrender.com/resources/home-program-log)

## Database setup

I set up a PostgreSQL database on Render and connected my Express app using the `DB_URL` environment variable. In pgAdmin 4, I ran [seed.sql](src/models/sql/seed.sql) to create the `patient_resources` table and add both guides.

## Redeploy from GitHub

In the [Render Dashboard](https://dashboard.render.com/), open **cse340-Mobility-Ehr** and select **Manual Deploy → Deploy latest commit**. Once the latest commit from `main` is **Live**, check both guides again.
