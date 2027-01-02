import { api } from './api';
import previousSample from '../../samples/previous-response.json';
import updatedSample from '../../samples/updated-response.json';
import sampleCode from '../../samples/frontend-example.jsx?raw';

export default function Compare({ projects, selection, run, refresh, show }) {
  const sample = selection.sample;

  function format(event) {
    const fields = event.currentTarget.form.elements;
    try {
      const previous = JSON.parse(fields.previous.value);
      const current = JSON.parse(fields.current.value);
      fields.previous.value = JSON.stringify(previous, null, 2);
      fields.current.value = JSON.stringify(current, null, 2);
    } catch {
      alert('Enter valid JSON in both response boxes first.');
    }
  }

  function clearInputs(event) {
    const fields = event.currentTarget.form.elements;
    fields.previous.value = '';
    fields.current.value = '';
    fields.code.value = '';
    fields.optional.value = '';
  }

  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    // Express expects an array of paths rather than a comma-separated string.
    values.optional = values.optional.split(',').map(path => path.trim()).filter(Boolean);

    run(async () => {
      const result = await api('/compare', 'POST', values);
      await refresh();
      show(result);
    });
  }

  if (!projects.length) {
    return <p>Create a project or open the sample on the dashboard first.</p>;
  }

  return (
    <form onSubmit={submit}>
      <h1>Compare responses</h1>
      <div className="fields">
        <label>Project
          <select name="projectId" defaultValue={selection.projectId}>
            {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </label>
        <label>API name
          <input name="apiName" defaultValue={sample ? 'Get employee' : ''} maxLength="80" required />
        </label>
        <label>Method
          <select name="method">
            <option>GET</option><option>POST</option><option>PUT</option>
            <option>PATCH</option><option>DELETE</option>
          </select>
        </label>
        <label>Endpoint path
          <input name="endpoint" defaultValue={sample ? '/employees/101' : ''}
            placeholder="/employees/101" maxLength="200" required />
        </label>
      </div>

      <div className="row between">
        <h2>JSON responses</h2>
        <div className="row">
          <button type="button" className="link" onClick={format}>Format JSON</button>
          <button type="button" className="link" onClick={clearInputs}>Clear inputs</button>
        </div>
      </div>
      <div className="fields">
        <div>
          <label className="row between">Previous version
            <input name="previousVersion" defaultValue="v1" maxLength="80" required />
          </label>
          <textarea name="previous" aria-label="Previous response" placeholder="Paste previous JSON"
            defaultValue={sample ? JSON.stringify(previousSample, null, 2) : ''}
            rows="13" maxLength="100000" spellCheck="false" required />
        </div>
        <div>
          <label className="row between">Updated version
            <input name="updatedVersion" defaultValue="v2" maxLength="80" required />
          </label>
          <textarea name="current" aria-label="Updated response" placeholder="Paste updated JSON"
            defaultValue={sample ? JSON.stringify(updatedSample, null, 2) : ''}
            rows="13" maxLength="100000" spellCheck="false" required />
        </div>
      </div>
      <label>Optional fields in the previous response
        <input name="optional" placeholder="$.email, $.address.city" />
      </label>
      <small>Separate paths with commas. Missing optional fields are marked for review.</small>

      <div className="row between">
        <h2>Frontend code (optional)</h2>
        <label className="row">Response variable
          <input name="variable" defaultValue="user" maxLength="60" required />
        </label>
      </div>
      <textarea name="code" aria-label="Frontend code" placeholder="const name = user.name;"
        defaultValue={sample ? sampleCode : ''} rows="5" maxLength="30000" spellCheck="false" />
      <div className="row between">
        <small>Use sample data without secrets. The endpoint is a label only.</small>
        <button>Compare &amp; save</button>
      </div>
    </form>
  );
}
