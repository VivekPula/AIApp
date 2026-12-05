import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { request } from '../api';
import AuthShell from '../components/AuthShell';
import PasswordField from '../components/PasswordField';

const DEMO_ACCOUNTS = [
  { label: 'Alice (Customer)', email: 'alice@test.com', password: 'password123' },
  { label: 'Bob (Customer)', email: 'bob@test.com', password: 'password123' },
  { label: 'Sam (Support)', email: 'support@test.com', password: 'password123' },
  { label: 'Admin', email: 'admin@test.com', password: 'password123' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LoginPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const trimmedEmail = email.trim();
  const emailInvalid = (touched.email || submitted) && !EMAIL_PATTERN.test(trimmedEmail);
  const passwordInvalid = (touched.password || submitted) && password.length === 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      emailRef.current?.focus();
      return;
    }
    if (!password) {
      passwordRef.current?.focus();
      return;
    }

    setLoading(true);
    try {
      const data = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      localStorage.setItem('token', data.token);
      if (data.user) {
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      const role = data.user?.role;
      navigate(role === 'admin' ? '/admin' : role === 'support' ? '/support' : '/chat');
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (account) => {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  };

  return (
    <AuthShell
      activeTab="login"
      title="Welcome back"
      subtitle="Sign in to view your orders and continue your support conversations."
    >
      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="mb-5 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--status-danger-ink)]"
        >
          {error}
        </div>
      )}

      <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="field-group">
          <label htmlFor="login-email" className="block text-sm font-medium text-[var(--ink-primary)] mb-1">
            Email address <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>
          </label>
          <input
            ref={emailRef}
            id="login-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
            placeholder="alice@test.com"
            aria-invalid={emailInvalid ? 'true' : 'false'}
            aria-describedby={emailInvalid ? 'login-email-error' : undefined}
            className="field-input"
          />
          <p id="login-email-error" className="field-error-msg">
            <span aria-hidden="true">!</span>
            <span>Enter a valid email address.</span>
          </p>
        </div>

        <PasswordField
          id="login-password"
          name="password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
          autoComplete="current-password"
          invalid={passwordInvalid}
          errorText="Please enter your password."
          inputRef={passwordRef}
        />

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full min-h-12 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>

        <p className="pt-1 text-center text-xs text-[var(--ink-secondary)]">
          New here?{' '}
          <Link to="/signup" className="font-semibold text-[var(--accent)] underline underline-offset-2">
            Create a customer account
          </Link>
        </p>
      </form>

      <details className="mt-6 pt-4 border-t border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)]">
        <summary className="cursor-pointer font-medium text-[var(--ink-primary)] select-none">
          Seeded demo accounts
        </summary>
        <p className="mt-2 text-[var(--ink-muted)]">
          Click to pre-fill credentials (password: <code className="font-mono-code">password123</code>):
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => fillDemo(acc)}
              className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
            >
              {acc.label}
            </button>
          ))}
        </div>
      </details>
    </AuthShell>
  );
};

export default LoginPage;
