# Mobility EHR | CSE 340

**[Open Mobility EHR on Render](https://cse340-mobility-ehr.onrender.com/)** · [Log in](https://cse340-mobility-ehr.onrender.com/login) · [Patient Resources](https://cse340-mobility-ehr.onrender.com/resources)

## Purpose and audience

I built Mobility EHR for CSE 340 to solve a problem I see in physical therapy. A patient might finish knee treatment and return six months later with a shoulder injury. This prototype keeps one patient profile and gives each episode of care its own intake history.

Patients, physical therapists and front desk admins use separate dashboards to manage callbacks. Anyone can read the patient guides without signing in.

## Demo accounts and permissions

**Use fictional information only.** All three demo accounts are shared, including the admin account.

### How to log in

1. Open the [Mobility EHR login page](https://cse340-mobility-ehr.onrender.com/login).
2. Find **Demo logins** below the **Log in** button.
3. Choose a role from the list. Start with **Patient** to follow the callback example below.
4. Copy that role’s email and password into the **Email address** and **Password** fields.
5. Select **Log in** to open the dashboard.
6. Select **Log out** in the top menu, then repeat these steps for **PT** and **Admin**.

### What each role can do

| Role               | Demo account                     | What this person can do                                                                                                                                                  |
| ------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Patient            | Alex Morgan · `alex@example.com` | Request a callback, choose a preferred therapist and track the response and status. Patients can edit or remove only their own messages before staff reply.              |
| Physical therapist | Sam Lee · `sam@example.com`      | Submit staff-only follow-ups, see only requests they submitted or were assigned, and reply to requests assigned to them.                                                 |
| Admin              | Dani Reyes · `dani@example.com`  | View all requests and their history, assign or reassign work, flag messages, respond and close answered requests. Manage accounts, setup codes, roles and public guides. |

Admins can archive and reactivate accounts. Archiving blocks sign-in and preserves history. Linked care or request records prevent a role change.

### Follow one callback

Log out between roles and use the same callback number throughout.

1. **Alex** asks “Where can I find my home program guide?” and selects Sam as the preferred therapist.
2. **Dani** opens **Clinic requests** and assigns the callback to Sam. A preference alone leaves the request unassigned.
3. **Sam** selects **Respond to request** and directs Alex to **Patient Resources**. Saving the reply locks the message and assignment.
4. **Dani** selects **Mark completed**.
5. **Alex** opens **Completed requests** and selects **Status history** to see **Submitted → Assigned → Completed**.

### Check the patient guides

Both guides load their titles and descriptions from PostgreSQL. Admins can publish, edit and delete guides under **Manage patient guides**.

- [Preparing for your first visit](https://cse340-mobility-ehr.onrender.com/resources/first-visit)
- [Your home program after your visit](https://cse340-mobility-ehr.onrender.com/resources/home-program-log)

## Technologies used

- **Node.js 24 and Express 5** run the app. I used MVC to separate [routes and controllers](src/controllers/routes.js), [database models](src/models) and [EJS views](src/views) styled with CSS.
- **PostgreSQL** stores the records. I used `pg` for queries and transactions and pgAdmin 4 to manage the database.
- **bcrypt** hashes passwords. `express-session` and `connect-pg-simple` store sign-in sessions in PostgreSQL.
- **Render** hosts the Express app and PostgreSQL database.

## Database setup

For a local copy, use Node.js 24, pnpm 10.9.0 and PostgreSQL 18. In pgAdmin 4, create an empty database named `mobility_ehr`. Open its **Query Tool** and run each file in order.

| Order | SQL file                                              | What it creates                                                                                     |
| ----- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1     | [patient-care.sql](src/models/sql/patient-care.sql)   | Accounts, patient and therapist profiles, care episodes and intake requests.                        |
| 2     | [communication.sql](src/models/sql/communication.sql) | Callbacks, staff follow-ups and the history of status changes and assignments.                      |
| 3     | [seed.sql](src/models/sql/seed.sql)                   | The public guide table and two starter guides. Running it again preserves edits to existing guides. |

These files create eight tables. The session store creates the ninth table, `session`, when needed. I set up the fictional accounts and case histories separately on Render. A fresh local database contains only the two starter guides.

[My ChatGPT conversation about database setup](https://chatgpt.com/s/cx_6b1e29728f748191881270ada2890f75)

### Run locally

1. From the project folder, run `pnpm install --frozen-lockfile`.
2. Create a local `.env` file alongside [server.js](server.js). Set `DB_URL` to your local PostgreSQL connection URL and `SESSION_SECRET` to a private random value. Keep this file out of Git.
3. Run `pnpm start` and open [localhost:3000](http://localhost:3000). Use the [Render demo](https://cse340-mobility-ehr.onrender.com/login) to try the three dashboards.

## Database entity relationship diagram (ERD)

A patient can have several care episodes, and each episode can have several intake requests. A callback belongs directly to a patient, so they can ask for a call before treatment starts. The app saves each status change and its history in one transaction.

![Mobility EHR ERD showing how patient profiles connect to episodes and intake requests, and how callbacks connect to staff and status history](docs/mobility-ehr-erd.svg)

[Open the full-size ERD](docs/mobility-ehr-erd.svg) · [View the pgAdmin 4 export with column types](docs/pgadmin-schema.png)

## Testing summary

I used fictional records in local PostgreSQL to test patient history, sign-in, role permissions, callbacks and guide management. All 89 automated checks passed in that run, including nine that covered simultaneous changes. I kept the test files local.

[My ChatGPT conversation about testing](https://chatgpt.com/s/cx_6b1e2912abf08191b2ae79593ac30ada)

## Known limitations

- The admin intake form is a preview. It does not save submissions.
- Each request supports one staff response. Patients start a new callback for another question.
- Five additional checks showed that a pending admin action could restore a session after a role change. I updated session handling and still need to rerun those five checks.

## Render setup and deployment

In the [Render Dashboard](https://dashboard.render.com/), open **cse340-Mobility-Ehr → Environment**. Render passes these settings to the app when it starts.

### Private settings

- Set `DB_URL` to the **Internal Database URL** from Render PostgreSQL. Express uses it to connect to the database.
- Set `SESSION_SECRET` to a private random value. Express uses it to sign the session ID in the browser’s cookie so it can detect changes to that ID.

### Public demo logins

To show a demo account below the [login form](https://cse340-mobility-ehr.onrender.com/login), enter that account’s existing password in the matching variable.

| Render variable         | Demo account                     |
| ----------------------- | -------------------------------- |
| `DEMO_PATIENT_PASSWORD` | Alex Morgan · `alex@example.com` |
| `DEMO_PT_PASSWORD`      | Sam Lee · `sam@example.com`      |
| `DEMO_ADMIN_PASSWORD`   | Dani Reyes · `dani@example.com`  |

These variables only control what the page displays. For example, if you change `DEMO_PT_PASSWORD`, visitors see the new value, but Sam’s password stays the same. At login, bcrypt checks the password the visitor enters against Sam’s saved password hash in PostgreSQL.

**Anyone who sees Dani’s password can use the admin dashboard.** Leave a variable blank to hide that login. Hiding it leaves the account and its password unchanged.

### Redeploy from GitHub

Save any changes to the environment settings. To deploy from GitHub manually, select **Manual Deploy → Deploy latest commit**. Once the latest commit from `main` is **Live**, check both guides and sign in with each demo role.
