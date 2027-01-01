import { useState } from 'react';
import { ArrowRight, FileCode2 } from 'lucide-react';
import { GitCompareArrows } from 'lucide-react';
import { api } from './api';

export function Brand() {
  return (
    <strong className="brand">
      <i>
        <GitCompareArrows size={23} />
      </i>
      API Impact Analyzer
    </strong>
  );
}

export default function Login({ run, busy, refresh, alert, mode }) {
  const [register, setRegister] = useState(true);
  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    run(async () => {
      await api(register ? '/auth/register' : '/auth/login', 'POST', values);
      await refresh();
    });
  }
  return (
    <div className="login">
      <section className="hero">
        <Brand />
        <div>
          <small className="caps">API compatibility</small>
          <h1>
            See what changed.
            <br />
            <em>Find what breaks.</em>
          </h1>
          <p>Compare two JSON responses and trace changes to the exact lines that use them.</p>
          <div className="example">
            <div className="row">
              <FileCode2 /> GET /employees/101
            </div>
            <code className="minus">− &nbsp; "salary": 50000</code>
            <code className="plus">+ &nbsp; "salary": "50000"</code>
            <code>user.salary.toFixed(2)</code>
            <small>Line 3 &nbsp; · &nbsp; Expected a number, received a string</small>
          </div>
        </div>
      </section>
      <section>
        <form onSubmit={submit} className="stack">
          <small className="caps">{mode} workspace</small>
          <h1>{register ? 'Create account' : 'Welcome back'}</h1>
          {mode === 'Demo' && (
            <p>Use test details. Demo accounts and reports reset when the backend restarts.</p>
          )}
          {alert}
          {register && (
            <label>
              Name
              <input autoComplete="name" name="name" required maxLength="60" />
            </label>
          )}
          <label>
            Email
            <input type="email" autoComplete="email" name="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              placeholder="At least 8 characters"
              name="password"
              minLength="8"
              required
            />
          </label>
          <button className="primary" disabled={busy}>
            {register ? 'Create account' : 'Sign in'}
            <ArrowRight />
          </button>
          <button type="button" className="link" onClick={() => setRegister(!register)}>
            {register ? 'Already registered? Sign in' : 'New here? Create account'}
          </button>
        </form>
      </section>
    </div>
  );
}
