import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ZodError } from 'zod';
import { connect } from './db.js';
import { authentication } from './auth.js';
import { routes } from './routes.js';

export function createApp(db, secret) {
  const app = express();
  app.use(helmet(), cookieParser(), express.json({ limit: '1mb' }));
  app.get('/api/health', (req, res) =>
    res.json({
      hasSession: Boolean(req.cookies.session),
      mode: db.demo ? 'Demo' : 'MongoDB',
      ai: !!(process.env.GROQ_MODEL && process.env.GROQ_API_KEY),
    })
  );
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && !req.is('application/json'))
      return res.status(415).json({ error: 'JSON body required.' });
    next();
  });
  const auth = authentication(db, secret);
  app.use('/api/auth', auth.router);
  app.use('/api', auth.requireUser, routes(db));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint.' }));
  app.use(express.static(resolve('../frontend/dist')));
  app.use((err, req, res, next) => {
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      return res.status(400).json({ error: issue.path.join('.') + ' ' + issue.message });
    }
    if (err.code === 11000)
      return res.status(409).json({ error: 'This email is already registered.' });
    if (err.type === 'entity.parse.failed')
      return res.status(400).json({ error: 'Invalid request JSON.' });
    if (err.status === 413) return res.status(413).json({ error: 'Request too large.' });
    if ([400, 404, 503].includes(err.status))
      return res.status(err.status).json({ error: err.message });
    res.status(500).json({ error: 'Unable to complete request. Check your database connection.' });
  });
  return app;
}

async function start() {
  const { MONGODB_URI, JWT_SECRET, NODE_ENV, PORT = 5000 } = process.env;
  if (NODE_ENV === 'production' && !MONGODB_URI) throw new Error('Production requires MongoDB.');
  if (MONGODB_URI && (!JWT_SECRET || JWT_SECRET.length < 32))
    throw new Error('Set JWT_SECRET to at least 32 random characters.');
  const db = await connect(MONGODB_URI);
  const app = createApp(db, JWT_SECRET || randomBytes(32).toString('hex'));
  const host = NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
  app.listen(PORT, host, () =>
    console.log(
      db.demo ? 'Temporary demo storage' : 'MongoDB connected',
      '• http://' + host + ':' + PORT
    )
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch((error) => {
    console.error(
      error.name === 'Error' && /^(Set JWT_SECRET|Production requires)/.test(error.message)
        ? error.message
        : 'Startup failed. Check MongoDB URI, user and network access.'
    );
    process.exitCode = 1;
  });
}
