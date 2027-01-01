import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from './api';

export function Badge({ value }) {
  const color = ['High', 'Potentially breaking'].includes(value)
    ? 'red'
    : value === 'Review'
      ? 'amber'
      : 'green';
  return <span className={'badge ' + color}>{value}</span>;
}

export function ReportTable({ rows, data, run, show, refresh }) {
  function remove(id) {
    if (confirm('Delete this saved comparison?'))
      run(async () => {
        await api('/reports/' + id, 'DELETE');
        await refresh();
      });
  }
  if (!rows.length)
    return (
      <div className="panel">
        <p>No comparisons to show.</p>
      </div>
    );
  return (
    <div className="table">
      <table>
        <thead>
          <tr>
            <th>API</th>
            <th>Project</th>
            <th>Compared</th>
            <th>Status</th>
            <th>Changes</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r._id}>
              <td>
                <b>{r.apiName}</b>
                <p>
                  {r.previousVersion} → {r.updatedVersion}
                </p>
              </td>
              <td>{data.projects.find((p) => p._id === r.projectId)?.name}</td>
              <td>{new Date(r.createdAt).toLocaleString()}</td>
              <td>
                <Badge value={r.status} />
              </td>
              <td>{r.count}</td>
              <td>
                <div className="row">
                  <button onClick={() => run(async () => show(await api('/reports/' + r._id)))}>
                    View
                  </button>
                  <button title="Delete report" className="icon" onClick={() => remove(r._id)}>
                    <Trash2 />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default function History(props) {
  const { projects, reports } = props.data;
  const [query, setQuery] = useState('');
  const [project, setProject] = useState('');
  const [status, setStatus] = useState('');
  const rows = reports.filter(
    (r) =>
      (!project || r.projectId === project) &&
      (!status || r.status === status) &&
      (r.apiName + ' ' + r.endpoint).toLowerCase().includes(query.toLowerCase())
  );
  return (
    <>
      <h1>Comparison history</h1>
      <div className="filters">
        <input
          aria-label="Search"
          placeholder="Search API name or path"
          onChange={(e) => setQuery(e.target.value)}
        />
        <select aria-label="Project filter" onChange={(e) => setProject(e.target.value)}>
          <option value="">All projects</option>
          {projects.map((p) => (
            <option value={p._id} key={p._id}>
              {p.name}
            </option>
          ))}
        </select>
        <select aria-label="Status filter" onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['Potentially breaking', 'Review', 'Additions only', 'Unchanged'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <ReportTable {...props} rows={rows} />
    </>
  );
}
