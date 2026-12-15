import React, { useRef, useState } from 'react';
import { LogIn, UserPlus, X } from 'lucide-react';
import { loginAccount, registerAccount, type AuthUser } from '../api/client';
import { useDialogFocus } from '../hooks/useDialogFocus';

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
  const dialogRef = useRef<HTMLElement>(null);

  useDialogFocus(dialogRef, true, busy ? undefined : onClose);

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
    <div
      className="account-dialog-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="account-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-dialog-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <button className="btn btn--outline account-dialog__close" type="button" aria-label="Close" disabled={busy} onClick={onClose}>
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
                data-dialog-autofocus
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
              data-dialog-autofocus={mode === 'login' ? true : undefined}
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
          disabled={busy}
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
