import { beforeAll, afterAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../server.js';
import { connect } from '../db.js';
import { compare, schema, statusFor } from '../comparator.js';
import { analyzeCode } from '../impactAnalyzer.js';

const diff = (a, b, optional) =>
  compare(schema(JSON.stringify(a)), schema(JSON.stringify(b)), optional);
it('ignores values and key ordering', () =>
  expect(diff({ a: 1, b: false }, { b: true, a: 2 })).toEqual([]));
it('detects nested removals', () => expect(diff({ a: { b: 1 } }, { a: {} })[0].path).toBe('$.a.b'));
it('does not double count a removed subtree', () =>
  expect(diff({ a: { b: 1 } }, {})).toHaveLength(1));
it('handles empty array evidence', () => expect(statusFor(diff([], [{ x: 1 }]))).toBe('Review'));
it('compares array item fields', () =>
  expect(diff([{ a: 1 }], [{ a: '1' }])[0].path).toBe('$[].a'));
it('flags nullable fields', () => expect(statusFor(diff({ a: 1 }, { a: null }))).toBe('Review'));
it('allows optional paths', () => expect(statusFor(diff({ a: 1 }, {}, ['$.a']))).toBe('Review'));
it('detects added fields', () => expect(statusFor(diff({}, { key: 'x' }))).toBe('Additions only'));
it('rejects invalid input', () => expect(() => schema('{', 'Old')).toThrow('invalid JSON'));
it('rejects primitive roots', () => expect(() => schema('1', 'Old')).toThrow('object or array'));
it('parses JSX, chained access and static brackets', () => {
  const changes = diff({ items: [{ name: 1 }] }, { items: [{}] });
  expect(analyzeCode('const view=<b>{user?.items[0]["name"]}</b>', 'user', changes)[0].line).toBe(
    1
  );
});
it('ignores unrelated variables and comments', () =>
  expect(analyzeCode('other.id // user.id', 'user', diff({ id: 1 }, {}))).toHaveLength(0));
it('reports incorrect syntax', () =>
  expect(() => analyzeCode('const = 1', 'user', [])).toThrow('Invalid JavaScript'));
it('rejects excessive depth', () =>
  expect(() => schema('['.repeat(40) + ']'.repeat(40))).toThrow('complex'));
const read = (name) => readFileSync(new URL('../../samples/' + name, import.meta.url), 'utf8');
const example = {
  apiName: 'Employee',
  method: 'GET',
  endpoint: '/employees/101',
  previousVersion: 'v1',
  updatedVersion: 'v2',
  previous: read('previous-response.json'),
  current: read('updated-response.json'),
  code: read('frontend-example.jsx'),
};
let agent, app, projectId, reportId;
const person = { name: 'Test', email: randomUUID() + '@example.com', password: 'only-a-test' };
beforeAll(async () => {
  // Only a fresh, random local test database is ever selected here.
  const uri =
    process.env.TEST_LOCAL_MONGO === 'yes'
      ? 'mongodb://127.0.0.1:27028/impact_test_' + randomUUID().replaceAll('-', '')
      : '';
  const db = await connect(uri);
  app = createApp(db, randomUUID());
  agent = request.agent(app);
  process.env.GROQ_API_KEY = '';
}, 15000);
afterAll(async () => {
  if (mongoose.connection.name?.startsWith('impact_test_')) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
it('requires sign-in', () => request(app).get('/api/reports').expect(401));
it('validates registration', () =>
  agent.post('/api/auth/register').send({ name: 'T' }).expect(400));
it('registers', () => agent.post('/api/auth/register').send(person).expect(201));
it('prevents duplicate accounts', () => agent.post('/api/auth/register').send(person).expect(409));
it('creates a project', async () => {
  const result = await agent.post('/api/projects').send({ name: 'Portal' }).expect(201);
  projectId = result.body._id;
});
it('renames the project', () =>
  agent
    .put('/api/projects/' + projectId)
    .send({ name: 'Team' })
    .expect(200));
it('rejects broken JSON samples', () =>
  agent
    .post('/api/compare')
    .send({ ...example, projectId, current: '{' })
    .expect(400));
it('saves nine changes and five references without raw samples', async () => {
  const { body } = await agent
    .post('/api/compare')
    .send({ ...example, projectId })
    .expect(201);
  expect(body.changes).toHaveLength(9);
  expect(body.changes.filter(change => change.severity === 'High')).toHaveLength(6);
  expect(body.changes.filter(change => change.severity === 'Low')).toHaveLength(3);
  expect(body.impacts).toHaveLength(5);
  expect(JSON.stringify(body)).not.toContain('50000');
  expect(body.code).toBeUndefined();
  reportId = body._id;
});
it('preserves reports without Groq', () =>
  agent.post('/api/explain').send({ reportId }).expect(503));
it('isolates accounts', async () => {
  const other = request.agent(app);
  await other
    .post('/api/auth/register')
    .send({ ...person, email: 'second-' + person.email })
    .expect(201);
  await other.get('/api/reports/' + reportId).expect(404);
  await other
    .delete('/api/projects/' + projectId)
    .send({})
    .expect(404);
  await other
    .post('/api/compare')
    .send({ ...example, projectId })
    .expect(404);
});
it('logs out and restores history on sign in', async () => {
  await agent.post('/api/auth/logout').send({}).expect(200);
  await agent.get('/api/dashboard').expect(401);
  await agent
    .post('/api/auth/login')
    .send({ ...person, password: 'incorrect' })
    .expect(401);
  await agent.post('/api/auth/login').send(person).expect(200);
  const { body } = await agent.get('/api/dashboard').expect(200);
  expect(body.reports[0]._id).toBe(reportId);
});
it('deletes a report', async () => {
  await agent
    .delete('/api/reports/' + reportId)
    .send({})
    .expect(200);
  await agent.get('/api/reports/' + reportId).expect(404);
});
it('deletes a project with reports', async () => {
  await agent
    .post('/api/compare')
    .send({ ...example, projectId })
    .expect(201);
  await agent
    .delete('/api/projects/' + projectId)
    .send({})
    .expect(200);
  await agent.get('/api/reports').expect(200, []);
});
it('detects empty array changing to string', () => {
  const changes = diff(
    { items: [] },
    { items: 'x' }
  );

  expect(changes[0].kind).toBe('Type changed');
  expect(changes[0].severity).toBe('High');
});

it('detects incompatible types even when null is present', () => {
  const changes = diff(
    [{ x: 1 }],
    [{ x: 'bad' }, { x: null }]
  );

  expect(changes[0].kind).toBe('Type changed');
  expect(changes[0].severity).toBe('High');
});
it('detects the correct multiline property location', () => {
  const code = 'const pin = user\n  .address\n  .pincode;';
  const changes = diff(
    { address: { pincode: 500075 } },
    { address: {} }
  );

  const result = analyzeCode(code, 'user', changes);

  expect(result).toHaveLength(1);
  expect(result[0].line).toBe(3);
});

it('detects destructured properties', () => {
  const code = 'const { name, email } = user;';
  const changes = diff(
    { name: 'Test', email: 'test@example.com' },
    {}
  );

  const result = analyzeCode(code, 'user', changes);

  expect(result).toHaveLength(2);
  expect(result.map(item => item.path)).toEqual([
    '$.name',
    '$.email'
  ]);
});
it('keeps a price type change when a list also gains a null item', () => {
  const changes = diff([{ price: 100 }], [null, { price: '100' }]);
  expect(changes).toHaveLength(2);
  expect(changes).toContainEqual({
    path: '$[].price', from: 'number', to: 'string', kind: 'Type changed', severity: 'High',
  });
  expect(changes).toContainEqual(expect.objectContaining({
    path: '$[]', kind: 'Nullable', severity: 'Review',
  }));
  expect(statusFor(changes)).toBe('Potentially breaking');
  const impacts = analyzeCode('user[0].price.toFixed(2)', 'user', changes);
  expect(impacts).toEqual([expect.objectContaining({
    field: '$[].price', kind: 'Type changed', operation: 'toFixed()',
  })]);
});

it('detects a missing nested field even if an object becomes nullable', () => {
  const changes = diff([{ name: 'A' }], [null, {}]);
  expect(changes).toContainEqual(expect.objectContaining({
    path: '$[].name', kind: 'Removed', severity: 'High',
  }));
});

it('compares items when some nested arrays are empty', () => {
  const changes = diff([[], [1]], [['1']]);
  expect(changes).toContainEqual(expect.objectContaining({
    path: '$[][]', kind: 'Type changed', severity: 'High',
  }));
});

it('skips descendants when a complete array loses all its items', () => {
  const changes = diff({ items: [{ price: 2 }] }, { items: [] });
  expect(changes).toEqual([expect.objectContaining({
    path: '$.items', kind: 'Array evidence changed', severity: 'Review',
  })]);
});

it('reports an object replaced by null once, without extra removals', () => {
  const changes = diff({ profile: { name: 'A' } }, { profile: null });
  expect(changes).toEqual([expect.objectContaining({
    path: '$.profile', kind: 'Nullable', severity: 'Review',
  })]);
});

it('matches the changed field even for a bracket key containing dots', () => {
  const changes = diff({ 'a.b': 10, a: { b: 1 } }, { 'a.b': '10', a: { b: 1 } });
  const impacts = analyzeCode('user.a.b; user["a.b"];', 'user', changes);
  expect(impacts).toHaveLength(1);
  expect(impacts[0].field).toBe('$["a.b"]');
});

it('does not report an array item for each field when the array becomes a string', () => {
  const changes = diff({ items: [{ id: 123 }] }, { items: 'text' });
  expect(changes).toEqual([{
    path: '$.items', from: 'array', to: 'string', kind: 'Type changed', severity: 'High',
  }]);
});

it('keeps the correct line for repeated reads and a destructured alias', () => {
  const changes = diff({ name: 'A' }, {});
  const code = 'user.name;\nuser?.name;\nconst { name: title } = user;';
  const impacts = analyzeCode(code, 'user', changes);
  expect(impacts.map(item => item.line)).toEqual([1, 2, 3]);
  expect(impacts.map(item => item.operation)).toEqual(['read', 'read', 'destructure']);
});
