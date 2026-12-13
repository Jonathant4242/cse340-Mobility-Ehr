import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import { ClinicSessionStore } from './src/models/accounts/session-store.js';
import routes from './src/controllers/routes.js';
import { loadAccount } from './src/middleware/auth.js';
import { logRequest, notFound, errorHandler } from './src/middleware/global.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

if (!process.env.SESSION_SECRET) {
  throw new Error('Set SESSION_SECRET before starting Mobility EHR.');
}

const production = app.get('env') === 'production' || process.env.RENDER === 'true';
if (production) {
  // Render forwards HTTPS requests to Express.
  app.set('trust proxy', 1);
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src', 'views'));
app.locals.user = null;
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

if (app.get('env') === 'development') {
  app.use(logRequest);
}

// Session setup adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/server.js
app.use(session({
  store: new ClinicSessionStore(),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: production,
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000,
  },
}));

app.use(loadAccount);
app.use(routes);
app.use(notFound);
app.use(errorHandler);

export const server = app.listen(port, (error) => {
  if (error) {
    console.error('Unable to start Mobility EHR:', error.message);
    process.exitCode = 1;
    return;
  }

  console.log(`Mobility EHR is running at http://localhost:${server.address().port}`);
});
