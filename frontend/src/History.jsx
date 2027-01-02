import { useState } from 'react';
import { api } from './api';

// The dashboard and history page share the same report table.
export function ReportTable({ rows, projects, run, refresh, show }) {
  function view(id) {
    run(async () => {
      const report = await api('/reports/' + id);
      show(report);
    });
  }

  function remove(id) {
    if (!confirm('Delete this comparison?')) return;
    run(async () => {
      await api('/reports/' + id, 'DELETE');
      await refresh();
    });
  }

  if (!rows.length) return <p>No comparisons to show.</p>;

  return (
    <div className="table">
      <table>
        <thead><tr>
          <th>API</th><th>Project</th><th>Date</th><th>Status</th><th>Changes</th><th>Actions</th>
        </tr></thead>
        <tbody>
          {rows.map(report => (
            <tr key={report._id}>
              <td>{report.apiName}<br /><small>{report.previousVersion} → {report.updatedVersion}</small></td>
              <td>{projects.find(p => p._id === report.projectId)?.name}</td>
              <td>{new Date(report.createdAt).toLocaleString()}</td>
              <td data-level={report.status}>{report.status}</td>
              <td>{report.count}</td>
              <td>
                <div className="row">
                  <button className="link" onClick={() => view(report._id)}>View</button>
                  <button className="link danger" onClick={() => remove(report._id)}>Delete</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function History({ data, run, refresh, show }) {
  const [search, setSearch] = useState('');
  const [project, setProject] = useState('');
  const [status, setStatus] = useState('');

  const rows = data.reports.filter(report => {
    if (project && report.projectId !== project) return false;
    if (status && report.status !== status) return false;
    const text = report.apiName + ' ' + report.endpoint;
    return text.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <>
      <h1>Comparison history</h1>
      <div className="fields">
        <label>Search
          <input type="search" placeholder="API name or path" onChange={e => setSearch(e.target.value)} />
        </label>
        <label>Project
          <select onChange={e => setProject(e.target.value)}>
            <option value="">All projects</option>
            {data.projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </label>
        <label>Status
          <select onChange={e => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option>Potentially breaking</option><option>Review</option>
            <option>Additions only</option><option>Unchanged</option>
          </select>
        </label>
      </div>
      <ReportTable rows={rows} projects={data.projects} run={run} refresh={refresh} show={show} />
    </>
  );
}
