import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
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

function required(record) {
  if (!record) throw Object.assign(new Error('Record not found.'), { status: 404 });
  return record;
}

// The dashboard and history only need a short version of each report.
function summary(report) {
  return {
    _id: report._id,
    projectId: report.projectId,
    apiName: report.apiName,
    method: report.method,
    endpoint: report.endpoint,
    previousVersion: report.previousVersion,
    updatedVersion: report.updatedVersion,
    status: report.status,
    createdAt: report.createdAt,
    count: report.changes.length,
  };
}

export function routes(db) {
  const router = Router();
  const owned = req => ({ _id: req.params.id, owner: req.owner });

  router.get('/dashboard', async (req, res) => {
    const filter = { owner: req.owner };
    const projects = await db.projects.all(filter);
    const reports = await db.reports.all(filter);
    res.json({ name: req.userName, projects, reports: reports.map(summary), demo: db.demo });
  });

  router.get('/projects', async (req, res) => {
    const projects = await db.projects.all({ owner: req.owner });
    res.json(projects);
  });

  router.post('/projects', async (req, res) => {
    const data = projectInput.parse(req.body);
    const project = await db.projects.add({ ...data, owner: req.owner });
    res.status(201).json(project);
  });

  router.put('/projects/:id', async (req, res) => {
    const data = projectInput.parse(req.body);
    const project = await db.projects.update(owned(req), data);
    res.json(required(project));
  });

  router.delete('/projects/:id', async (req, res) => {
    const filter = owned(req);
    required(await db.projects.first(filter));
    await db.reports.remove({ owner: req.owner, projectId: req.params.id });
    await db.projects.remove(filter);
    res.json({ ok: true });
  });

  router.post('/compare', async (req, res) => {
    // Separate raw samples and code so they never become part of the saved report.
    const { previous, current, code, ...info } = comparison.parse(req.body);
    const project = await db.projects.first({ owner: req.owner, _id: info.projectId });
    required(project);

    const previousSchema = schema(previous, 'Previous response');
    const updatedSchema = schema(current, 'Updated response');
    const knownPaths = previousSchema.map(field => field.path);
    for (const path of info.optional) {
      if (!knownPaths.includes(path)) {
        throw invalid('An optional path is missing from the previous response. Use paths like $.email.');
      }
    }

    const changes = compare(previousSchema, updatedSchema, info.optional);
    const impacts = analyzeCode(code, info.variable, changes);
    const status = statusFor(changes);
    const report = await db.reports.add({
      ...info, owner: req.owner, previousSchema, updatedSchema, changes, impacts, status,
    });
    res.status(201).json(report);
  });

  router.get('/reports', async (req, res) => {
    const reports = await db.reports.all({ owner: req.owner });
    res.json(reports.map(summary));
  });

  router.get('/reports/:id', async (req, res) => {
    const report = await db.reports.first(owned(req));
    res.json(required(report));
  });

  router.delete('/reports/:id', async (req, res) => {
    const filter = owned(req);
    required(await db.reports.first(filter));
    await db.reports.remove(filter);
    res.json({ ok: true });
  });

  const aiLimit = rateLimit({
    windowMs: 60000,
    limit: 5,
    message: { error: 'Wait a minute before requesting another explanation.' },
  });

  router.post('/explain', aiLimit, async (req, res) => {
    const reportId = z.string().uuid().parse(req.body?.reportId);
    const filter = { _id: reportId, owner: req.owner };
    const report = required(await db.reports.first(filter));
    if (report.aiExplanation) return res.json(report);

    const aiExplanation = await explain(report);
    const updated = await db.reports.update(filter, { aiExplanation });
    res.json(required(updated));
  });

  return router;
}

// Only a saved report's findings are sent to Python.
function explain(report) {
  const { GROQ_API_KEY, GROQ_MODEL, PYTHON_BIN, PATH, SystemRoot } = process.env;
  const unavailable = message => Object.assign(new Error(message), { status: 503 });
  if (!GROQ_API_KEY || !GROQ_MODEL) {
    throw unavailable('Groq is off. Configure the key and model in backend/.env. Your report is saved.');
  }

  const local = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python';
  const interpreter = resolve(import.meta.dirname, local);
  const python = PYTHON_BIN || (existsSync(interpreter) ? interpreter : 'python');
  const options = {
    cwd: import.meta.dirname,
    timeout: 22000,
    maxBuffer: 64000,
    env: { PATH, SystemRoot, PYTHONUTF8: '1', GROQ_API_KEY, GROQ_MODEL },
  };
  const evidence = {
    changes: report.changes.slice(0, 30),
    impacts: report.impacts.slice(0, 20),
  };

  return new Promise((resolve, reject) => {
    const child = execFile(python, ['groq_ai.py'], options, (error, output) => {
      if (error || !output.trim()) {
        reject(unavailable('Groq could not respond. Check Python, your key and model. Your report is saved.'));
      } else {
        resolve(output.trim());
      }
    });
    child.stdin.on('error', () => reject(unavailable('Could not start Python.')));
    child.stdin.end(JSON.stringify(evidence));
  });
}
