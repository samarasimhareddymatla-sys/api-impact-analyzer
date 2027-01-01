import { useEffect, useState } from 'react';
import { LayoutDashboard, History as Clock, LogOut, SquareSplitHorizontal } from 'lucide-react';
import { api } from './api';
import Login, { Brand } from './Login';
import Dashboard from './Dashboard';
import Compare from './Compare';
import Results from './Results';
import History from './History';

export default function App() {
  const [health, setHealth] = useState(null);
  const [data, setData] = useState(null);
  const [screen, setScreen] = useState('Dashboard');
  const [report, setReport] = useState(null);
  const [selection, setSelection] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function navigate(page) {
    setScreen(page);
    setError('');
    window.scrollTo(0, 0);
  }
  async function refresh() {
    setData(await api('/dashboard'));
  }
  async function run(task) {
    setError('');
    setBusy(true);
    try {
      await task();
    } catch (e) {
      setError(e.message);
      window.scrollTo(0, 0);
    } finally {
      setBusy(false);
    }
  }
  function logout() {
    setData(null);
    setReport(null);
    setSelection({});
    navigate('Dashboard');
  }
  useEffect(() => {
    window.addEventListener('signedout', logout);
    run(async () => {
      const config = await api('/health');
      setHealth(config);
      if (!config.hasSession) return;
      try {
        await refresh();
      } catch (e) {
        if (e.status !== 401) throw e;
      }
    });
    return () => window.removeEventListener('signedout', logout);
  }, []);
  function compare(projectId, sample = false) {
    setSelection({ projectId, sample });
    navigate('Compare');
  }
  function show(row) {
    setReport(row);
    navigate('Results');
  }
  const common = { run, busy, data, refresh, compare, show };
  const alert = error && (
    <div className="error" role="alert">
      {error}
    </div>
  );
  if (!health) return <main>{alert || 'Connecting…'}</main>;
  if (!data) return <Login {...common} mode={health.mode} alert={alert} />;
  const tabs = [
    ['Dashboard', LayoutDashboard],
    ['Compare', SquareSplitHorizontal],
    ['History', Clock],
  ];
  return (
    <>
      <header>
        <nav>
          <Brand />
          <div className="tabs">
            {tabs.map(([name, Icon]) => (
              <button
                key={name}
                className={screen === name ? 'selected' : ''}
                onClick={() => (name === 'Compare' ? compare() : navigate(name))}
              >
                <Icon />
                {name}
              </button>
            ))}
          </div>
          <div className="row account">
            <span className="avatar" title={data.name}>
              {data.name[0].toUpperCase()}
            </span>
            <button
              className="icon"
              title="Log out"
              aria-label="Log out"
              onClick={() =>
                run(async () => {
                  await api('/auth/logout', 'POST');
                  logout();
                })
              }
            >
              <LogOut />
            </button>
          </div>
        </nav>
      </header>
      <main>
        <div className="row between">
          <small className="caps">Workspace / {screen}</small>
          <small className="mode">
            {data.demo ? 'Demo · data resets on backend restart' : 'MongoDB connected'}
          </small>
        </div>
        {alert}
        {screen === 'Dashboard' && <Dashboard {...common} />}
        {screen === 'Compare' && <Compare {...common} selection={selection} />}
        {screen === 'Results' && <Results {...common} report={report} ai={health.ai} />}
        {screen === 'History' && <History {...common} />}
      </main>
    </>
  );
}
