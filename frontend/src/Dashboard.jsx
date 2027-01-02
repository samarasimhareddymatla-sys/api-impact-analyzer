import { useState } from 'react';
import { api } from './api';
import { ReportTable } from './History';

export default function Dashboard({ data, run, refresh, compare, show }) {
  const [editing, setEditing] = useState(null);
  const { projects, reports } = data;
  const breaking = reports.filter(r => r.status === 'Potentially breaking').length;
  const unchanged = reports.filter(r => r.status === 'Unchanged').length;

  function save(event) {
    event.preventDefault();
    const project = Object.fromEntries(new FormData(event.currentTarget));
    run(async () => {
      if (editing._id) await api('/projects/' + editing._id, 'PUT', project);
      else await api('/projects', 'POST', project);
      setEditing(null);
      await refresh();
    });
  }

  function remove(project) {
    if (!confirm('Delete ' + project.name + ' and all its reports?')) return;
    run(async () => {
      await api('/projects/' + project._id, 'DELETE');
      setEditing(null);
      await refresh();
    });
  }

  function openSample() {
    run(async () => {
      let project = projects.find(p => p.name === 'Employee portal');
      if (!project) {
        project = await api('/projects', 'POST', { name: 'Employee portal', description: 'Sample API' });
        await refresh();
      }
      compare(project._id, true);
    });
  }

  return (
    <>
      <div className="row between">
        <h1>Dashboard</h1>
        <div className="row">
          <button className="secondary" onClick={openSample}>Open sample</button>
          <button onClick={() => setEditing({})}>New project</button>
        </div>
      </div>
      <div className="summary">
        <span>Projects <b>{projects.length}</b></span>
        <span>Comparisons <b>{reports.length}</b></span>
        <span>Potentially breaking <b>{breaking}</b></span>
        <span>Unchanged <b>{unchanged}</b></span>
      </div>

      {editing && (
        <form key={editing._id || 'new'} className="edit" onSubmit={save}>
          <h2>{editing._id ? 'Edit project' : 'New project'}</h2>
          <label>Project name<input name="name" defaultValue={editing.name} required maxLength="80" autoFocus /></label>
          <label>Description<input name="description" defaultValue={editing.description} maxLength="300" /></label>
          <div className="row">
            <button>Save project</button>
            <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      <h2>Projects</h2>
      {!projects.length && <p>Create a project or open the sample to compare two employee responses.</p>}
      {projects.map(project => (
        <div className="row between project" key={project._id}>
          <div><b>{project.name}</b><div className="muted">{project.description}</div></div>
          <div className="row">
            <button className="link" onClick={() => compare(project._id)}>Compare</button>
            <button className="link" onClick={() => setEditing(project)}>Edit</button>
            <button className="link danger" onClick={() => remove(project)}>Delete</button>
          </div>
        </div>
      ))}

      <h2>Recent comparisons</h2>
      <ReportTable rows={reports.slice(0, 5)} projects={projects} run={run} refresh={refresh} show={show} />
    </>
  );
}
