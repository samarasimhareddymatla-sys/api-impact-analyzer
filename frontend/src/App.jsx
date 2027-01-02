import { useEffect, useState } from 'react';
import { api } from './api';
import Login from './Login';
import Dashboard from './Dashboard';
import Compare from './Compare';
import Results from './Results';
import History from './History';

export default function App() {
  const [page, setPage] = useState('Dashboard');
  const [health, setHealth] = useState(null);
  const [data, setData] = useState(null);
  const [selection, setSelection] = useState({});
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function goTo(name) {
    setPage(name);
    setError('');
    window.scrollTo(0, 0);
  }

  function signOut() {
    setData(null);
    setReport(null);
    setSelection({});
    goTo('Dashboard');
  }

  // Handle loading and errors in one place for all five screens.
  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      if (err.status === 401) signOut();
      setError(err.message);
      window.scrollTo(0, 0);
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    setData(await api('/dashboard'));
  }

  useEffect(() => {
    run(async () => {
      const config = await api('/health');
      setHealth(config);
      if (config.hasSession) await refresh();
    });
  }, []);

  function compare(projectId, sample = false) {
    setSelection({ projectId, sample });
    goTo('Compare');
  }

  function showReport(result) {
    setReport(result);
    goTo('Results');
  }

  function logout() {
    run(async () => {
      await api('/auth/logout', 'POST');
      signOut();
    });
  }

  const message = error && <p role="alert">{error}</p>;
  if (!health && error) {
    return <main>{message}<button onClick={() => window.location.reload()}>Retry</button></main>;
  }
  if (!health) return <main>Connecting to the server...</main>;
  if (!data) {
    return <Login mode={health.mode} run={run} refresh={refresh} busy={busy} message={message} />;
  }

  return (
    <>
      <header>
        <nav>
          <strong>API Impact Analyzer</strong>
          <button disabled={busy} className={page === 'Dashboard' ? 'active' : ''}
            onClick={() => goTo('Dashboard')}>Dashboard</button>
          <button disabled={busy} className={page === 'Compare' ? 'active' : ''}
            onClick={() => compare()}>Compare</button>
          <button disabled={busy} className={page === 'History' ? 'active' : ''}
            onClick={() => goTo('History')}>History</button>
          <button disabled={busy} onClick={logout}>Log out</button>
        </nav>
      </header>

      <main>
        <div className="row between muted">
          <span>Signed in as {data.name}</span>
          <span>{data.demo ? 'Demo data resets on restart' : 'MongoDB connected'}</span>
        </div>
        {message}

        <fieldset disabled={busy}>
          {page === 'Dashboard' && (
            <Dashboard data={data} run={run} refresh={refresh} compare={compare} show={showReport} />
          )}
          {page === 'Compare' && (
            <Compare projects={data.projects} selection={selection} run={run} refresh={refresh} show={showReport} />
          )}
          {page === 'History' && (
            <History data={data} run={run} refresh={refresh} show={showReport} />
          )}
          {page === 'Results' && (
            <Results report={report} ai={health.ai} run={run} update={setReport} compare={compare} busy={busy} />
          )}
        </fieldset>
      </main>
    </>
  );
}
