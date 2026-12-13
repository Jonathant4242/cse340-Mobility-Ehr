import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import db from '../db.js';

const PgStore = connectPgSimple(session);

export class ClinicSessionStore extends PgStore {
  constructor() {
    super({ pool: db, createTableIfMissing: true });
  }

  set(sid, data, done) {
    if (!data.accountId || data.newLogin) {
      delete data.newLogin;
      return super.set(sid, data, done);
    }

    // A late notice must never recreate a session that logout or an admin removed.
    db.query(
      `UPDATE "session" SET sess = $1, expire = $2::timestamptz
       WHERE sid = $3 AND sess->>'accountId' = $4 AND expire > NOW()`,
      [data, data.cookie.expires, sid, String(data.accountId)],
      error => done?.(error)
    );
  }
}
