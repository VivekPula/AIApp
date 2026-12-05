import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { request } from '../api';
import AuthShell from '../components/AuthShell';
import PasswordField from '../components/PasswordField';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SignupPage = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();

  const nameInvalid = (touched.name || submitted) && trimmedName.length < 2;
  const emailInvalid = (touched.email || submitted) && !EMAIL_PATTERN.test(trimmedEmail);
  const passwordInvalid = (touched.password || submitted) && password.length < 8;
  const confirmInvalid =
    (touched.confirmPassword || submitted) &&
    (confirmPassword.length === 0 || confirmPassword !== password);

  const markTouched = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleConfirmChange = (e) => {
    const nextVal = e.target.value;
    setConfirmPassword(nextVal);
    if (confirmRef.current) {
      confirmRef.current.setCustomValidity(
        nextVal !== password ? 'Passwords do not match.' : ''
      );
    }
  };

  const handlePasswordChange = (e) => {
    const nextVal = e.target.value;
    setPassword(nextVal);
    if (confirmRef.current && confirmPassword) {
      confirmRef.current.setCustomValidity(
        confirmPassword !== nextVal ? 'Passwords do not match.' : ''
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setServerError('');

    if (trimmedName.length < 2) {
      nameRef.current?.focus();
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      emailRef.current?.focus();
      return;
    }
    if (password.length < 8) {
      passwordRef.current?.focus();
      return;
    }
    if (confirmPassword !== password) {
      confirmRef.current?.setCustomValidity('Passwords do not match.');
      confirmRef.current?.focus();
      return;
    }

    setLoading(true);
    try {
      const data = await request('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password,
        }),
      });
      localStorage.setItem('token', data.token);
      if (data.user) {
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      navigate('/chat');
    } catch (err) {
      setServerError(err.message || 'Could not create your account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      activeTab="signup"
      title="Create your account"
      subtitle="Start a conversation with support and track your orders in one place."
    >
      {serverError && (
        <div
          role="alert"
          aria-live="polite"
          className="mb-5 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--status-danger-ink)]"
        >
          {serverError}
        </div>
      )}

      <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="field-group">
          <label htmlFor="signup-name" className="block text-sm font-medium text-[var(--ink-primary)] mb-1">
            Full name <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>
          </label>
          <input
            ref={nameRef}
            id="signup-name"
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            enterKeyHint="next"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => markTouched('name')}
            placeholder="Alex Rivera"
            aria-invalid={nameInvalid ? 'true' : 'false'}
            aria-describedby={nameInvalid ? 'signup-name-error' : undefined}
            className="field-input"
          />
          <p id="signup-name-error" className="field-error-msg">
            <span aria-hidden="true">!</span>
            <span>Enter your full name (at least 2 characters).</span>
          </p>
        </div>

        <div className="field-group">
          <label htmlFor="signup-email" className="block text-sm font-medium text-[var(--ink-primary)] mb-1">
            Email address <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>
          </label>
          <p id="signup-email-hint" className="text-xs text-[var(--ink-muted)] mb-1.5">
            Format: you@example.com
          </p>
          <input
            ref={emailRef}
            id="signup-email"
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
            onBlur={() => markTouched('email')}
            placeholder="alex@example.com"
            aria-invalid={emailInvalid ? 'true' : 'false'}
            aria-describedby={emailInvalid ? 'signup-email-hint signup-email-error' : 'signup-email-hint'}
            className="field-input"
          />
          <p id="signup-email-error" className="field-error-msg">
            <span aria-hidden="true">!</span>
            <span>Enter a valid email address such as you@example.com.</span>
          </p>
        </div>

        <PasswordField
          id="signup-password"
          name="password"
          label="Password"
          value={password}
          onChange={handlePasswordChange}
          onBlur={() => markTouched('password')}
          autoComplete="new-password"
          minLength={8}
          hint="At least 8 characters"
          invalid={passwordInvalid}
          errorText="Password must be at least 8 characters long."
          inputRef={passwordRef}
        />

        <PasswordField
          id="signup-confirm"
          name="confirmPassword"
          label="Confirm password"
          value={confirmPassword}
          onChange={handleConfirmChange}
          onBlur={() => markTouched('confirmPassword')}
          autoComplete="new-password"
          minLength={8}
          invalid={confirmInvalid}
          errorText="Passwords must match."
          inputRef={confirmRef}
        />

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full min-h-12 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {loading ? 'Creating account...' : 'Create account'}
        </button>

        <p className="pt-2 text-center text-xs text-[var(--ink-secondary)]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[var(--accent)] underline underline-offset-2">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export default SignupPage;
