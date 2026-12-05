import { useId, useState } from 'react';

const PasswordField = ({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  autoComplete,
  hint,
  errorText,
  invalid,
  minLength,
  required = true,
  placeholder = '••••••••',
  inputRef,
}) => {
  const [visible, setVisible] = useState(false);
  const hintId = useId();
  const errorId = useId();
  const warningId = useId();

  const describedBy = [
    hint ? hintId : null,
    invalid && errorText ? errorId : null,
  ]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <div className="field-group">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <label htmlFor={id} className="text-sm font-medium text-[var(--ink-primary)]">
          {label} {required && <span aria-hidden="true" className="text-[var(--status-danger-ink)]">*</span>}
        </label>
      </div>

      {hint && (
        <p id={hintId} className="text-xs text-[var(--ink-muted)] mb-1.5">
          {hint}
        </p>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          minLength={minLength}
          required={required}
          placeholder={placeholder}
          aria-invalid={invalid ? 'true' : 'false'}
          aria-describedby={describedBy}
          data-error={errorId}
          className="field-input pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-pressed={visible}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-describedby={warningId}
          className="absolute inset-y-1.5 right-1.5 inline-flex items-center justify-center rounded-md px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] transition-colors"
        >
          {visible ? (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.58 10.58A2 2 0 0013.42 13.42M9.88 5.09A9.77 9.77 0 0112 4.88c5.05 0 9.27 3.11 10.5 7.12a10.45 10.45 0 01-2.29 3.87M6.61 6.61A10.48 10.48 0 001.5 12c1.23 4.01 5.45 7.12 10.5 7.12 1.8 0 3.5-.4 5-.1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
        <span id={warningId} className="visually-hidden">
          Warning: toggling this reveals your password on screen.
        </span>
      </div>

      {errorText && (
        <p id={errorId} className="field-error-msg">
          <span aria-hidden="true">!</span>
          <span>{errorText}</span>
        </p>
      )}
    </div>
  );
};

export default PasswordField;
