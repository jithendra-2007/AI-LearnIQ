import { useState } from 'react';
import {
  BrainCircuit,
  TrendingUp,
  Target,
  CalendarClock,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FEATURES = [
  {
    icon: TrendingUp,
    title: 'Retention Prediction',
    desc: 'Scikit-learn pipeline paired with an Ebbinghaus baseline curve.',
  },
  {
    icon: Target,
    title: 'Weak-Topic Detection',
    desc: 'Pinpoints topics losing strength before exam time.',
  },
  {
    icon: CalendarClock,
    title: 'Smart Study Planner',
    desc: 'Schedules revisions ordered by predicted recall risk.',
  },
  {
    icon: ShieldCheck,
    title: 'Honest AI Metrics',
    desc: 'Measured quiz results are always separated from model estimates.',
  },
];

export function AuthPage() {
  const { login, register } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    daily_study_goal_mins: 60,
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'daily_study_goal_mins' ? Number(value) : value,
    }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register' && form.full_name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!form.email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: form.email.trim(), password: form.password });
        toast.success('Welcome back to AI LearnIQ!');
      } else {
        await register({
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password: form.password,
          daily_study_goal_mins: form.daily_study_goal_mins || 60,
        });
        toast.success('Account created! Start by adding a subject and topic.');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="row" style={{ gap: 12 }}>
          <div className="brand-mark" style={{ width: 44, height: 44 }}>
            <BrainCircuit size={24} />
          </div>
          <div>
            <div className="brand-name" style={{ fontSize: 20 }}>
              AI LearnIQ
            </div>
            <div className="brand-tag">Knowledge Retention System</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <h1>
            Remember more with{' '}
            <span className="gradient-text">science-backed AI revision</span>.
          </h1>
          <p className="muted" style={{ fontSize: 16, maxWidth: 500, lineHeight: 1.65 }}>
            Track real quiz performance, forecast knowledge decay using an explicit Ebbinghaus
            baseline and Scikit-learn ML pipeline, and plan revisions when they matter most.
          </p>

          <div className="auth-features">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div className="auth-feature" key={title}>
                <Icon size={20} color="#a78bfa" style={{ marginBottom: 8 }} />
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{title}</div>
                <div className="muted text-xs" style={{ lineHeight: 1.45 }}>
                  {desc}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs muted">
          Built with React · Express.js · PostgreSQL · Python &amp; Scikit-learn
        </div>
      </section>

      <section className="auth-panel">
        <div className="card card-highlight auth-card animate-in">
          <div style={{ marginBottom: 20 }}>
            <div className="tabs" style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              <button
                type="button"
                className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                Create Account
              </button>
            </div>
          </div>

          <h2 style={{ fontSize: 22, marginBottom: 6 }}>
            {mode === 'login' ? 'Sign in to your dashboard' : 'Create your student account'}
          </h2>
          <p className="muted text-sm" style={{ marginBottom: 20 }}>
            {mode === 'login'
              ? 'Access your saved topics, quiz history, and retention forecasts.'
              : 'All data is persisted in PostgreSQL with hashed credentials.'}
          </p>

          {error && (
            <div className="notice notice-danger" style={{ marginBottom: 16 }}>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-grid">
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="full_name">Full Name</label>
                <input
                  id="full_name"
                  name="full_name"
                  type="text"
                  className="input"
                  placeholder="e.g. Aisha Patel"
                  value={form.full_name}
                  onChange={handleChange}
                  autoComplete="name"
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                name="email"
                type="email"
                className="input"
                placeholder="student@university.edu"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                className="input"
                placeholder="Minimum 8 characters"
                value={form.password}
                onChange={handleChange}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
              />
            </div>

            {mode === 'register' && (
              <div className="field">
                <label htmlFor="daily_study_goal_mins">Daily Study Goal (minutes)</label>
                <input
                  id="daily_study_goal_mins"
                  name="daily_study_goal_mins"
                  type="number"
                  min={15}
                  max={480}
                  step={15}
                  className="input"
                  value={form.daily_study_goal_mins}
                  onChange={handleChange}
                />
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: '100%', padding: '12px 16px', marginTop: 6 }}
            >
              {submitting ? (
                <>
                  <span className="spinner" />
                  {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                </>
              ) : (
                <>
                  {mode === 'login' ? 'Sign In' : 'Create Account'}
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="notice notice-info" style={{ marginTop: 20, fontSize: 12.5 }}>
            <span>
              Optional sample account: if you ran the explicit PostgreSQL seed script (`npm run
              seed`), check `README.md` for the demo student credentials. New accounts start clean
              with zero fake data.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
