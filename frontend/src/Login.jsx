import { useState } from 'react';
import { api } from './api';

export default function Login({ mode, run, refresh, busy, message }) {
  const [register, setRegister] = useState(false);

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const user = Object.fromEntries(form);

    run(async () => {
      const path = register ? '/auth/register' : '/auth/login';
      await api(path, 'POST', user);
      await refresh();
    });
  }

  return (
    <>
      <header><nav><strong>API Impact Analyzer</strong></nav></header>
      <main className="login">
        <h1>{register ? 'Create account' : 'Sign in'}</h1>
        <p>Compare API responses and find affected lines in your frontend code.</p>
        {mode === 'Demo' && <p className="muted">Demo accounts and reports reset on restart.</p>}
        {message}
        <form onSubmit={submit}>
          {register && <label>Name<input name="name" autoComplete="name" maxLength="60" required /></label>}
          <label>Email<input type="email" name="email" autoComplete="email" required /></label>
          <label>Password
            <input type="password" name="password" minLength="8" required
              autoComplete={register ? 'new-password' : 'current-password'} />
          </label>
          {register && <small>Use at least 8 characters.</small>}
          <button disabled={busy}>{register ? 'Create account' : 'Sign in'}</button>
        </form>
        <button className="link" disabled={busy} onClick={() => setRegister(!register)}>
          {register ? 'Already registered? Sign in' : 'Create a new account'}
        </button>
      </main>
    </>
  );
}
