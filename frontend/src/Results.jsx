import { api } from './api';

function download(report) {
  const { owner, ...data } = report;
  const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'comparison-' + report._id + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function Results({ report, ai, run, update, compare, busy }) {
  const { changes, impacts } = report;

  // Use the saved changes for all counts, including when Groq is disabled.
  const high = changes.filter(c => c.severity === 'High').length;
  const review = changes.filter(c => c.severity === 'Review').length;
  const low = changes.filter(c => c.severity === 'Low').length;
  const added = changes.filter(c => c.kind === 'Added').length;
  const removed = changes.filter(c => c.kind === 'Removed').length;

  function explain() {
    run(async () => {
      const result = await api('/explain', 'POST', { reportId: report._id });
      update(result);
    });
  }

  return (
    <>
      <div className="row between">
        <h1>{report.apiName}</h1>
        <div className="row">
          <button className="secondary" onClick={() => download(report)}>Download JSON</button>
          <button onClick={() => compare(report.projectId)}>New comparison</button>
        </div>
      </div>
      <div className="row">
        <code>{report.method} {report.endpoint}</code>
        <span>{report.previousVersion} → {report.updatedVersion}</span>
        <span data-level={report.status}>{report.status}</span>
        <small>{new Date(report.createdAt).toLocaleString()}</small>
      </div>
      <div className="summary">
        <span>Total changes <b>{changes.length}</b></span>
        <span data-level="High">High <b>{high}</b></span>
        <span data-level="Review">Review <b>{review}</b></span>
        <span data-level="Low">Low <b>{low}</b></span>
      </div>

      <div className="row between">
        <h2>Contract changes</h2>
        <small>{added} added · {removed} removed</small>
      </div>
      {changes.length === 0 ? <p>The response structures match.</p> : (
        <div className="table">
          <table>
            <thead><tr>
              <th>Field path</th><th>Previous</th><th>Updated</th><th>Change</th><th>Severity</th>
            </tr></thead>
            <tbody>
              {changes.map(change => (
                <tr key={change.path}>
                  <td><code>{change.path}</code></td>
                  <td>{change.from}</td>
                  <td>{change.to}</td>
                  <td>{change.kind}</td>
                  <td data-level={change.severity}>{change.severity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>Frontend impact ({impacts.length})</h2>
      {impacts.length === 0 ? <p>No affected references found in the supplied code.</p> : (
        <div className="table">
          <table>
            <thead><tr><th>Line</th><th>Reference</th><th>Operation</th><th>Change</th></tr></thead>
            <tbody>
              {impacts.map((item, index) => (
                <tr key={index}>
                  <td>{item.line}</td>
                  <td><code>{report.variable + item.path.slice(1)}</code></td>
                  <td>{item.operation}</td>
                  <td>{item.kind}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>Groq explanation</h2>
      {report.aiExplanation && <p className="explanation">{report.aiExplanation}</p>}
      {!report.aiExplanation && !ai && <p>Groq is disabled. Configure the key and model in the backend.</p>}
      {!report.aiExplanation && ai && (
        <>
          <p>Review field names before sharing up to 30 changes and 20 references with Groq.</p>
          <button onClick={explain}>{busy ? 'Requesting...' : 'Explain changes'}</button>
        </>
      )}
    </>
  );
}
