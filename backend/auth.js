import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

const credentials = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(8).refine(
    value => Buffer.byteLength(value) <= 72,
    'Use at most 72 bytes for the password.'
  ),
});
const registration = credentials.extend({ name: z.string().trim().min(1).max(60) });

export function authentication(db, secret) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    message: { error: 'Too many attempts. Try again later.' },
  });
  const cookie = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };

  function signIn(res, user) {
    const token = jwt.sign({ sub: user._id }, secret, { expiresIn: '8h' });
    res.cookie('session', token, { ...cookie, maxAge: 8 * 60 * 60 * 1000 });
    res.json({ name: user.name });
  }

  router.post('/register', limit, async (req, res) => {
    const { name, email, password } = registration.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await db.users.add({ name, email, passwordHash });
    signIn(res.status(201), user);
  });

  router.post('/login', limit, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await db.users.first({ email });
    const valid = user && await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Incorrect email or password.' });
    signIn(res, user);
  });

  router.post('/logout', (req, res) => {
    res.clearCookie('session', cookie);
    res.json({ ok: true });
  });

  // Only a verified session can supply the owner used by project and report queries.
  async function requireUser(req, res, next) {
    let session;
    try {
      session = jwt.verify(req.cookies.session, secret, { algorithms: ['HS256'] });
    } catch {
      return res.status(401).json({ error: 'Sign in to continue.' });
    }
    const user = await db.users.first({ _id: session.sub });
    if (!user) return res.status(401).json({ error: 'Please sign in again.' });
    req.owner = user._id;
    req.userName = user.name;
    next();
  }

  return { router, requireUser };
}
