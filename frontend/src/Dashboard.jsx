import { useState } from 'react';
import { Folder, Plus, Pencil, Trash2, ArrowRight, FlaskConical } from 'lucide-react';
import { api } from './api';
import { ReportTable } from './History';

export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([name, value, color]) => (
        <div key={name}>
          <small>{name}</small>
          <strong className={color}>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export default function Dashboard(props) {
  const {
    data: { projects, reports },
    run,
    busy,
    refresh,
    compare,
  } = props;
  const [editing, setEditing] = useState(null);
  function save(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    run(async () => {
      if (editing._id) await api('/projects/' + editing._id, 'PUT', values);
      else await api('/projects', 'POST', values);
      setEditing(null);
      await refresh();
    });
  }
  function remove(project) {
    if (confirm('Delete ' + project.name + ' and all its reports?'))
      run(async () => {
        await api('/projects/' + project._id, 'DELETE');
        setEditing(null);
        await refresh();
      });
  }
  function demo() {
    run(async () => {
      const sample =
        projects.find((p) => p.name === 'Employee portal') ||
        (await api('/projects', 'POST', {
          name: 'Employee portal',
          description: 'Sample API comparison',
        }));
      await refresh();
      compare(sample._id, true);
    });
  }
  return (
    <>
      <div className="title">
        <h1>Dashboard</h1>
        <button className="primary" onClick={() => setEditing({})}>
          <Plus />
          New project
        </button>
      </div>
      <Stats
        items={[
          ['Projects', projects.length],
          ['Comparisons', reports.length],
          [
            'Potentially breaking',
            reports.filter((r) => r.status === 'Potentially breaking').length,
            'red',
          ],
          ['Unchanged', reports.filter((r) => r.status === 'Unchanged').length, 'green'],
        ]}
      />
      <div className="banner row between">
        <div>
          <h3>
            <FlaskConical /> Try a sample comparison
          </h3>
          <p>Trace a change in the employee API to five frontend references.</p>
        </div>
        <button disabled={busy} onClick={demo}>
          Open sample <ArrowRight />
        </button>
      </div>
      {editing && (
        <form key={editing._id || 'new'} className="panel stack" onSubmit={save}>
          <h2>{editing._id ? 'Edit project' : 'New project'}</h2>
          <label>
            Project name
            <input name="name" defaultValue={editing.name} required maxLength="80" autoFocus />
          </label>
          <label>
            Description
            <input name="description" defaultValue={editing.description} maxLength="300" />
          </label>
          <div className="row">
            <button disabled={busy} className="primary">
              Save project
            </button>
            <button type="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <h2>Projects</h2>
      <div className="panel">
        {projects.length === 0 && <p>Create your first project or open the sample above.</p>}
        {projects.map((p) => (
          <div key={p._id} className="project row">
            <Folder />
            <div className="grow">
              <b>{p.name}</b>
              <p>{p.description}</p>
            </div>
            <button className="icon" title="Edit project" onClick={() => setEditing(p)}>
              <Pencil />
            </button>
            <button className="icon" title="Delete project" onClick={() => remove(p)}>
              <Trash2 />
            </button>
            <button onClick={() => compare(p._id)}>
              Compare <ArrowRight />
            </button>
          </div>
        ))}
      </div>
      <h2>Recent comparisons</h2>
      <ReportTable {...props} rows={reports.slice(0, 5)} />
    </>
  );
}
