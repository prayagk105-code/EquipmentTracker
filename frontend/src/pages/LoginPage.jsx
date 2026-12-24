import { useState } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';

export default function LoginPage({ onLogin, checking, sessionError, retrySession }) {
  const [credentials, setCredentials] = useState({ login: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  function update(event) {
    const { name, value } = event.target;
    setCredentials(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: '', form: '' }));
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;

    const login = credentials.login.trim();
    const validation = {};
    if (!login) validation.login = 'Enter your username or email.';
    if (!credentials.password) validation.password = 'Enter your password.';

    const firstError = Object.keys(validation)[0];
    if (firstError) {
      setErrors(validation);
      event.currentTarget.elements.namedItem(firstError)?.focus();
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await onLogin({ login, password: credentials.password });
    } catch (error) {
      const message = error.status === 429 ? 'Too many attempts. Wait a minute and try again.' : error.message;
      setErrors({ ...error.fields, form: message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="login">
      <header className="login-header">
        <span className="app-name">Equipment Tracker</span>
      </header>
      <main className="login-main">
        <div className="login-layout">
          <aside className="login-overview" aria-labelledby="readiness-title">
            <h2 id="readiness-title">Equipment readiness</h2>
            <p>Check which assets are ready for your next deployment.</p>
            <ul className="readiness-list">
              <li className="available"><span>Available</span><small>Ready to deploy</small></li>
              <li className="in-use"><span>In use</span><small>Currently in operation</small></li>
              <li className="maintenance"><span>Maintenance</span><small>Out for service</small></li>
            </ul>
          </aside>
          <section className="login-panel" aria-labelledby="login-title">
            <header className="login-heading">
              <h1 id="login-title">Sign in</h1>
              <p>Use your username or email to access the inventory.</p>
            </header>

            {checking && (
              <p className="login-state" role="status">
                <LoaderCircle className="spinner" size={18} aria-hidden="true" /> Checking your session...
              </p>
            )}
            {!checking && sessionError && (
              <div className="login-state">
                <p className="inline-error" role="alert">{sessionError}</p>
                <button className="button secondary" type="button" onClick={retrySession}>Try again</button>
              </div>
            )}
            {!checking && !sessionError && (
              <form className="form-fields" onSubmit={submit} noValidate>
                <div className="field">
                  <label htmlFor="login">Username or email</label>
                  <input id="login" name="login" autoComplete="username" autoCapitalize="none" maxLength={254}
                    value={credentials.login} onChange={update} disabled={saving} required
                    aria-invalid={Boolean(errors.login)} aria-describedby={errors.login ? 'login-error' : undefined} />
                  {errors.login && <span className="field-error" id="login-error">{errors.login}</span>}
                </div>
                <div className="field">
                  <div className="password-label">
                    <label htmlFor="password">Password</label>
                    <button type="button" className="text-button" aria-controls="password"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword(previous => !previous)}>
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input id="password" name="password" type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password" maxLength={128} value={credentials.password}
                    onChange={update} disabled={saving} required aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? 'password-error' : undefined} />
                  {errors.password && <span className="field-error" id="password-error">{errors.password}</span>}
                </div>
                {errors.form && <p className="inline-error" role="alert">{errors.form}</p>}
                <button className="button primary login-submit" disabled={saving}>
                  {saving ? 'Signing in...' : 'Sign in'}
                  {!saving && <ArrowRight size={17} aria-hidden="true" />}
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
