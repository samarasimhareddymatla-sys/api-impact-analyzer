import { Download, Sparkles, ArrowRight } from 'lucide-react';
import { api } from './api';
import { Badge } from './History';
import { Stats } from './Dashboard';

function download(report) {
  const { owner, ...data } = report;
  const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'comparison-' + report._id + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Results({ report: r, ai, run, busy, show, compare }) {
  const count = (kind) => r.changes.filter((c) => c.kind === kind).length;
  const highCount = r.changes.filter(
  (change) => change.severity === 'High'
).length;

const reviewCount = r.changes.filter(
  (change) => change.severity === 'Review'
).length;

const lowCount = r.changes.filter(
  (change) => change.severity === 'Low'
).length;
  function explain() {
    run(async () => show(await api('/explain', 'POST', { reportId: r._id })));
  }
  return (
    <>
      <div className="title">
        <div>
          <h1>{r.apiName}</h1>
          <code>
            {r.method} {r.endpoint} &nbsp; · &nbsp; {r.previousVersion} → {r.updatedVersion}
          </code>
        </div>
        <div className="row">
          <button onClick={() => download(r)}>
            <Download />
            Download JSON
          </button>
          <button className="primary" onClick={() => compare(r.projectId)}>
            New comparison
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="row">
        <Badge value={r.status} />
        <small>{new Date(r.createdAt).toLocaleString()}</small>
      </div>
      <Stats
        items={[
          ['Total changes', r.changes.length],
          ['Removed', count('Removed'), 'red'],
          ['Added', count('Added'), 'green'],
          ['Frontend references', r.impacts.length],
        ]}
      />
      <h2>Severity summary</h2>

      <Stats
        items={[
          ['High severity', highCount, 'red'],
          ['Review required', reviewCount, 'amber'],
          ['Low severity', lowCount, 'green'],
          ['Total changes', r.changes.length]
        ]}
      />
      <h2>Contract changes</h2>
      {r.changes.length ? (
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Field path</th>
                <th>Previous</th>
                <th>Updated</th>
                <th>Change</th>
                <th>Severity</th>
              </tr>
            </thead>
            <tbody>
              {r.changes.map((c) => (
                <tr key={c.path}>
                  <td>
                    <code>{c.path}</code>
                  </td>
                  <td>{c.from}</td>
                  <td>{c.to}</td>
                  <td>{c.kind}</td>
                  <td>
                    <Badge value={c.severity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="panel">The response structures match.</div>
      )}
      <p className="note">
        Findings apply to these samples. Confirm optional fields and possible renames with the API
        owner.
      </p>
      <h2>Frontend impact</h2>
      {r.impacts.length ? (
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Line</th>
                <th>Reference</th>
                <th>Operation</th>
                <th>Risk</th>
              </tr>
            </thead>
            <tbody>
              {r.impacts.map((item, i) => (
                <tr key={i}>
                  <td>{item.line}</td>
                  <td>
                    <code>{r.variable + item.path.slice(1)}</code>
                  </td>
                  <td>{item.operation}</td>
                  <td>{item.kind}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="panel">No affected references found in the supplied code.</div>
      )}
      <section className="banner">
        <div className="row between">
          <h3>
            <Sparkles /> Groq explanation
          </h3>
          {!r.aiExplanation && (
            <button onClick={explain} disabled={!ai || busy}>
              {busy ? 'Requesting…' : 'Explain changes'}
            </button>
          )}
        </div>
        <p className="explain">
          {r.aiExplanation ||
            (ai
              ? 'Sends up to 30 structural findings and 20 references to Groq. Review field names before sharing.'
              : 'Optional. Set GROQ_API_KEY and GROQ_MODEL in backend/.env to enable explanations.')}
        </p>
      </section>
    </>
  );
}
