import React, { useState } from 'react';
import { LogIn, UserPlus, X } from 'lucide-react';
import { loginAccount, registerAccount, type AuthUser } from '../api/client';

interface AccountDialogProps {
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const AccountDialog: React.FC<AccountDialogProps> = ({
  initialMode = 'login',
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result =
        mode === 'register'
          ? await registerAccount({ username, email, password })
          : await loginAccount({ email, password });
      onAuthenticated(result.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Account request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="account-dialog-backdrop" role="presentation" onClick={onClose}>
      <section
        className="account-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="btn btn--outline account-dialog__close" type="button" aria-label="Close" onClick={onClose}>
          <X size={17} />
        </button>
        <h2 id="account-dialog-title">
          {mode === 'register' ? 'Create your account' : 'Welcome back'}
        </h2>
        <p>Sign in to save yacht availability alerts and email reminders.</p>
        <form onSubmit={submit}>
          {mode === 'register' && (
            <label>
              Username
              <input
                autoComplete="username"
                minLength={3}
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && <p className="account-dialog__error" role="alert">{error}</p>}
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {mode === 'register' ? <UserPlus size={16} /> : <LogIn size={16} />}
            {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <button
          type="button"
          className="account-dialog__switch"
          onClick={() => {
            setMode((current) => (current === 'register' ? 'login' : 'register'));
            setError(null);
          }}
        >
          {mode === 'register' ? 'Already registered? Sign in' : 'New here? Create an account'}
        </button>
      </section>
    </div>
  );
};
