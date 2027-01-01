import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { compare, invalid, schema, statusFor } from './comparator.js';
import { analyzeCode } from './impactAnalyzer.js';

const label = z.string().trim().min(1).max(80);
const projectInput = z.object({ name: label, description: z.string().trim().max(300).default('') });
const comparison = z.object({
  projectId: z.string().uuid(),
  apiName: label,
  endpoint: z
    .string()
    .trim()
    .max(200)
    .regex(/^\/[^?#\s]*$/, 'Enter a path like /users without query parameters.'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  previousVersion: label,
  updatedVersion: label,
  previous: z.string().min(1).max(100000),
  current: z.string().min(1).max(100000),
  code: z.string().max(30000).default(''),
  variable: z
    .string()
    .max(60)
    .regex(/^[A-Za-z_$][\w$]*$/, 'Use one JavaScript variable name.')
    .default('user'),
  optional: z.array(z.string().max(400)).max(100).default([]),
});

function required(row) {
  if (!row) throw Object.assign(new Error('Record not found.'), { status: 404 });
  return row;
}
function summary({
  _id,
  projectId,
  apiName,
  method,
  endpoint,
  previousVersion,
  updatedVersion,
  status,
  createdAt,
  changes,
}) {
  return {
    _id,
    projectId,
    apiName,
    method,
    endpoint,
    previousVersion,
    updatedVersion,
    status,
    createdAt,
    count: changes.length,
  };
}
function explain(report) {
  const { GROQ_API_KEY, GROQ_MODEL, PYTHON_BIN } = process.env;
  const unavailable = (message) => Object.assign(new Error(message), { status: 503 });
  if (!GROQ_API_KEY || !GROQ_MODEL)
    throw unavailable(
      'Groq is off. Configure the key and model in backend/.env. Your report is saved.'
    );
  const local = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python';
  const python = PYTHON_BIN || (existsSync(local) ? local : 'python');
  return new Promise((resolve, reject) => {
    const child = execFile(
      python,
      ['groq_ai.py'],
      {
        timeout: 22000,
        maxBuffer: 64000,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          PYTHONUTF8: '1',
          GROQ_API_KEY,
          GROQ_MODEL,
        },
      },
      (error, result) => {
        if (error || !result.trim())
          reject(
            unavailable(
              'Groq could not respond. Check Python, your key and model. Your report is saved.'
            )
          );
        else resolve(result.trim());
      }
    );
    child.stdin.on('error', () => reject(unavailable('Could not start Python.')));
    child.stdin.end(
      JSON.stringify({ changes: report.changes.slice(0, 30), impacts: report.impacts.slice(0, 20) })
    );
  });
}

export function routes(db) {
  const router = Router();
  const owned = (req) => ({ owner: req.owner, _id: req.params.id });
  router.get('/dashboard', async (req, res) => {
    const filter = { owner: req.owner };
    const projects = await db.projects.all(filter);
    const reports = await db.reports.all(filter);
    res.json({ name: req.userName, projects, reports: reports.map(summary), demo: db.demo });
  });
  router.get('/projects', async (req, res) =>
    res.json(await db.projects.all({ owner: req.owner }))
  );
  router.post('/projects', async (req, res) => {
    const data = projectInput.parse(req.body);
    res.status(201).json(await db.projects.add({ ...data, owner: req.owner }));
  });
  router.put('/projects/:id', async (req, res) => {
    res.json(required(await db.projects.update(owned(req), projectInput.parse(req.body))));
  });
  router.delete('/projects/:id', async (req, res) => {
    required(await db.projects.first(owned(req)));
    await db.reports.remove({ owner: req.owner, projectId: req.params.id });
    await db.projects.remove(owned(req));
    res.json({ ok: true });
  });
  router.post('/compare', async (req, res) => {
    const { previous, current, code, ...info } = comparison.parse(req.body);
    required(await db.projects.first({ owner: req.owner, _id: info.projectId }));
    const previousSchema = schema(previous, 'Previous response');
    const updatedSchema = schema(current, 'Updated response');
    if (info.optional.some((path) => !previousSchema.some((f) => f.path === path)))
      throw invalid(
        'An optional path is missing from the previous response. Use paths like $.email.'
      );
    const changes = compare(previousSchema, updatedSchema, info.optional);
    const impacts = analyzeCode(code, info.variable, changes);
    const report = await db.reports.add({
      ...info,
      owner: req.owner,
      previousSchema,
      updatedSchema,
      changes,
      impacts,
      status: statusFor(changes),
    });
    res.status(201).json(report);
  });
  router.get('/reports', async (req, res) =>
    res.json((await db.reports.all({ owner: req.owner })).map(summary))
  );
  router.get('/reports/:id', async (req, res) =>
    res.json(required(await db.reports.first(owned(req))))
  );
  router.delete('/reports/:id', async (req, res) => {
    required(await db.reports.first(owned(req)));
    await db.reports.remove(owned(req));
    res.json({ ok: true });
  });
  const aiLimit = rateLimit({
    windowMs: 60000,
    limit: 5,
    message: { error: 'Wait a minute before requesting another explanation.' },
  });
  router.post('/explain', aiLimit, async (req, res) => {
    const filter = { _id: z.string().uuid().parse(req.body?.reportId), owner: req.owner };
    const report = required(await db.reports.first(filter));
    if (report.aiExplanation) return res.json(report);
    const aiExplanation = await explain(report);
    res.json(required(await db.reports.update(filter, { aiExplanation })));
  });
  return router;
}
