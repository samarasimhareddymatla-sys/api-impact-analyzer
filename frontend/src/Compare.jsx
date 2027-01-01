import { useState } from 'react';
import { ArrowRight, Braces, FileCode2 } from 'lucide-react';
import { api } from './api';
import oldSample from '../../samples/previous-response.json';
import newSample from '../../samples/updated-response.json';
import snippet from '../../samples/frontend-example.jsx?raw';

const pretty = (obj) => JSON.stringify(obj, null, 2);
export default function Compare({ selection, data, run, refresh, show, busy }) {
  const sample = selection.sample;
  const [previous, setPrevious] = useState(sample ? pretty(oldSample) : '');
  const [current, setCurrent] = useState(sample ? pretty(newSample) : '');
  const [code, setCode] = useState(sample ? snippet : '');
  const [problem, setProblem] = useState('');
  function format() {
    try {
      const left = pretty(JSON.parse(previous)),
        right = pretty(JSON.parse(current));
      setPrevious(left);
      setCurrent(right);
      setProblem('');
    } catch {
      setProblem('Both inputs must contain valid JSON.');
    }
  }
  function submit(event) {
    event.preventDefault();
    setProblem('');
    const values = Object.fromEntries(new FormData(event.target));
    values.optional = values.optional
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    run(async () => {
      const report = await api('/compare', 'POST', { ...values, previous, current, code });
      await refresh();
      show(report);
    });
  }
  if (!data.projects.length)
    return <div className="panel">Create a project or open the sample from Dashboard first.</div>;
  return (
    <>
      <h1>Compare responses</h1>
      <form onSubmit={submit} className="stack">
        <section className="panel fields">
          <label>
            Project
            <select name="projectId" defaultValue={selection.projectId}>
              {data.projects.map((p) => (
                <option value={p._id} key={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            API name
            <input
              name="apiName"
              required
              maxLength="80"
              placeholder="Get employee"
              defaultValue={sample ? 'Get employee' : ''}
            />
          </label>
          <label>
            Method
            <select name="method">
              {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Endpoint path
            <input
              name="endpoint"
              required
              maxLength="200"
              placeholder="/employees/101"
              defaultValue={sample ? '/employees/101' : ''}
            />
          </label>
        </section>
        <div className="row between">
          <h3>
            <Braces /> JSON responses
          </h3>
          <div className="row">
            <button type="button" onClick={format}>
              Format JSON
            </button>
            <button
              type="button"
              onClick={() => {
                setPrevious('');
                setCurrent('');
                setCode('');
                setProblem('');
              }}
            >
              Clear inputs
            </button>
          </div>
        </div>
        {problem && <div className="error">{problem}</div>}
        <div className="split">
          {[
            [previous, setPrevious, 'Previous', 'previousVersion', 'v1'],
            [current, setCurrent, 'Updated', 'updatedVersion', 'v2'],
          ].map(([text, set, title, name, version]) => (
            <section className="editor" key={name}>
              <div className="row between">
                <b>{title} response</b>
                <input
                  aria-label={title + ' version'}
                  name={name}
                  defaultValue={version}
                  required
                  maxLength="80"
                />
              </div>
              <textarea
                aria-label={title + ' response'}
                placeholder="Paste JSON here"
                value={text}
                onChange={(e) => set(e.target.value)}
                required
                maxLength="100000"
                spellCheck="false"
              />
            </section>
          ))}
        </div>
        <section className="panel stack">
          <label>
            Optional fields in the previous contract
            <input name="optional" placeholder="$.email, $.address.city" />
          </label>
          <p>Separate paths with commas. Missing optional fields are marked for review.</p>
          <div className="row between">
            <h3>
              <FileCode2 /> Frontend code (optional)
            </h3>
            <label className="inline">
              Response variable
              <input name="variable" defaultValue="user" required />
            </label>
          </div>
          <textarea
            aria-label="Frontend code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength="30000"
            placeholder="const name = user.name;"
            spellCheck="false"
          />
          <p>Use sample data without secrets. Only field paths, types and findings are saved.</p>
        </section>
        <div className="row end">
          <button className="primary" disabled={busy}>
            Compare & save <ArrowRight />
          </button>
        </div>
      </form>
    </>
  );
}
