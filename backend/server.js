import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { ZodError } from 'zod';
import { connect } from './db.js';
import { authentication } from './auth.js';
import { routes } from './routes.js';

export function createApp(db, secret) {
  const app = express();
  const auth = authentication(db, secret);
  app.use(helmet());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && !req.is('application/json')) {
      return res.status(415).json({ error: 'JSON body required.' });
    }
    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({
      hasSession: Boolean(req.cookies.session),
      mode: db.demo ? 'Demo' : 'MongoDB',
      ai: Boolean(process.env.GROQ_MODEL && process.env.GROQ_API_KEY),
    });
  });

  app.use('/api/auth', auth.router);
  app.use('/api', auth.requireUser, routes(db));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint.' }));
  app.use(express.static(resolve(import.meta.dirname, '../frontend/dist')));
  app.use(handleError);
  return app;
}

// Express passes errors from all route handlers here.
function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const message = [issue.path.join('.'), issue.message].join(' ').trim();
    return res.status(400).json({ error: message });
  }
  if (err.code === 11000) return res.status(409).json({ error: 'This email is already registered.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request JSON.' });
  if (err.status === 413) return res.status(413).json({ error: 'Request too large.' });
  if ([400, 404, 503].includes(err.status)) return res.status(err.status).json({ error: err.message });
  res.status(500).json({ error: 'Unable to complete request. Check your database connection.' });
}

async function start() {
  const { MONGODB_URI, JWT_SECRET, NODE_ENV, PORT = 5000 } = process.env;
  const production = NODE_ENV === 'production';
  if (production && !MONGODB_URI) throw new Error('Production requires MongoDB.');
  if (MONGODB_URI && (!JWT_SECRET || JWT_SECRET.length < 32)) {
    throw new Error('Set JWT_SECRET to at least 32 random characters.');
  }

  const db = await connect(MONGODB_URI);
  const app = createApp(db, JWT_SECRET || randomBytes(32).toString('hex'));
  const host = production ? '0.0.0.0' : '127.0.0.1';
  const storage = db.demo ? 'Temporary demo storage' : 'MongoDB connected';
  app.listen(PORT, host, () => console.log(storage, '• http://' + host + ':' + PORT));
}

// Importing createApp in a test should not start a second server.
if (process.argv[1] === import.meta.filename) {
  start().catch(error => {
    const configError = /^(Set JWT_SECRET|Production requires)/.test(error.message);
    console.error(configError ? error.message : 'Startup failed. Check MongoDB URI, user and network access.');
    process.exitCode = 1;
  });
}
