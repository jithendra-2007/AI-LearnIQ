import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Target,
  Sparkles,
  BookOpenCheck,
  CalendarClock,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  ClipboardCheck,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MetricCard } from '../components/MetricCard';
import { RetentionBadge } from '../components/RetentionBadge';
import { EmptyState } from '../components/EmptyState';
import {
  formatPercent,
  formatDateTime,
  formatRelativeHours,
  getPriorityMeta,
  getScoreColor,
} from '../utils/formatters';

export function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [weakTopics, setWeakTopics] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [predictionsMeta, setPredictionsMeta] = useState(null);

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const [sumRes, trendRes, weakRes, sessRes, predRes] = await Promise.all([
        api.getAnalyticsSummary(),
        api.getAnalyticsTrends({ days: 30 }),
        api.getWeakTopics(),
        api.listStudySessions({ status: 'planned' }),
        api.getPredictionsOverview(),
      ]);
      setSummary(sumRes);
      setTrends(trendRes.points || []);
      setWeakTopics(weakRes.topics || []);
      setSessions((sessRes.sessions || []).slice(0, 5));
      setPredictionsMeta(predRes.model_info || null);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRefreshPredictions = async () => {
    setRefreshing(true);
    try {
      await api.refreshPredictions();
      toast.success('Retention predictions refreshed from latest learning history.');
      await loadDashboard();
    } catch (err) {
      toast.error(err.message || 'Could not refresh predictions.');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, display: 'flex', justifyContent: 'center' }}>
        <div className="row">
          <span className="spinner" />
          <span className="muted">Loading your learning dashboard...</span>
        </div>
      </div>
    );
  }

  const measured = summary?.measured || {};
  const estimated = summary?.estimated || {};
  const hasTopics = (measured.total_topics || 0) > 0;
  const predictionSource = estimated.source || 'baseline';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Welcome Banner */}
      <div className="card card-highlight animate-in">
        <div className="row-between wrap">
          <div>
            <div className="row" style={{ marginBottom: 8 }}>
              <RetentionBadge
                source={predictionSource}
                label={
                  predictionSource === 'ml_model'
                    ? `ML Active · ${predictionsMeta?.model_name || 'Scikit-learn'}`
                    : 'Baseline Active · Ebbinghaus'
                }
              />
              {predictionsMeta?.training_data_source && (
                <span className="badge badge-neutral">
                  Data: {predictionsMeta.training_data_source === 'postgresql_history'
                    ? 'PostgreSQL History'
                    : 'Synthetic Calibration'}
                </span>
              )}
            </div>
            <h2 style={{ fontSize: 23, marginBottom: 4 }}>
              Welcome back, {user?.full_name?.split(' ')[0] || 'Student'}
            </h2>
            <p className="muted text-sm">
              Daily goal: <strong style={{ color: '#f1f5f9' }}>{user?.daily_study_goal_mins || 60} mins</strong>
              {' · '}Completed today:{' '}
              <strong style={{ color: '#6ee7b7' }}>{measured.study_minutes_today || 0} mins</strong>
            </p>
          </div>
          <div className="row wrap">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleRefreshPredictions}
              disabled={refreshing || !hasTopics}
            >
              <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
              {refreshing ? 'Updating...' : 'Refresh Predictions'}
            </button>
            <Link to="/quizzes" className="btn btn-primary">
              <ClipboardCheck size={15} />
              Take a Quiz
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="notice notice-danger">
          <AlertTriangle size={17} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Row */}
      <div className="kpi-grid">
        <MetricCard
          label="Avg Quiz Score"
          value={measured.avg_quiz_score != null ? formatPercent(measured.avg_quiz_score) : '—'}
          subtext={`${measured.total_attempts || 0} attempts recorded`}
          icon={Target}
          accent="linear-gradient(90deg, #10b981, #38bdf8)"
          source="measured"
        />
        <MetricCard
          label="Avg Est. Retention"
          value={
            estimated.avg_retention != null ? formatPercent(estimated.avg_retention) : '—'
          }
          subtext={`${estimated.predicted_topics || 0} topics forecasted`}
          icon={Sparkles}
          accent="linear-gradient(90deg, #8b5cf6, #6366f1)"
          source={predictionSource}
        />
        <MetricCard
          label="Topics Tracked"
          value={measured.total_topics ?? 0}
          subtext={`${measured.total_materials || 0} study materials`}
          icon={BookOpenCheck}
          accent="linear-gradient(90deg, #3b82f6, #22d3ee)"
          source="measured"
        />
        <MetricCard
          label="Weak Topics Flagged"
          value={estimated.weak_topic_count ?? 0}
          subtext={`${measured.upcoming_sessions || 0} sessions planned`}
          icon={AlertTriangle}
          accent="linear-gradient(90deg, #f43f5e, #f59e0b)"
          source={predictionSource}
          sourceLabel="Forecast"
        />
      </div>

      {!hasTopics ? (
        <div className="card">
          <EmptyState
            icon={BookOpenCheck}
            title="Your learning workspace is ready"
            description="No fake student records are preloaded. Create your first subject and topic, add study notes or links, and complete a quiz to generate real measured scores and personalized retention predictions."
            action={
              <div className="row wrap" style={{ justifyContent: 'center' }}>
                <Link to="/topics" className="btn btn-primary">
                  Add First Subject &amp; Topic
                  <ArrowRight size={15} />
                </Link>
                <Link to="/settings" className="btn btn-secondary">
                  View ML Model Details
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <div className="grid-main-side">
          {/* Measured Performance Trend */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Measured Quiz Performance (30 Days)</h3>
                <p className="card-subtitle">Actual recorded quiz percentages over time</p>
              </div>
              <RetentionBadge source="measured" />
            </div>
            {trends.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title="No quiz attempts yet"
                description="Complete your first interactive quiz to plot measured accuracy trends."
                action={
                  <Link to="/quizzes" className="btn btn-primary btn-sm">
                    Create or Take Quiz
                  </Link>
                }
              />
            ) : (
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer>
                  <AreaChart data={trends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{
                        background: '#0e162e',
                        border: '1px solid rgba(148,163,184,0.22)',
                        borderRadius: 10,
                        color: '#f1f5f9',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="avg_score"
                      name="Measured Score (%)"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fill="url(#scoreGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Upcoming Revisions */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Upcoming Study Plan</h3>
                <p className="card-subtitle">Next scheduled sessions</p>
              </div>
              <Link to="/planner" className="btn btn-ghost btn-sm">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            {sessions.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No planned sessions"
                description="Use the Smart Study Planner to auto-generate revision blocks from retention risk."
                action={
                  <Link to="/planner" className="btn btn-secondary btn-sm">
                    Open Planner
                  </Link>
                }
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: 'rgba(10,16,34,0.75)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5, color: '#f1f5f9' }}>
                        {s.topic_title || 'General Study'}
                      </div>
                      <div className="row text-xs muted" style={{ marginTop: 3, gap: 6 }}>
                        <Clock size={12} />
                        <span>{formatDateTime(s.planned_for)}</span>
                        <span>· {s.duration_minutes}m</span>
                      </div>
                    </div>
                    <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                      {s.session_type}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Weak Topics Table */}
      {hasTopics && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Weak-Topic Identification &amp; Retention Risk</h3>
              <p className="card-subtitle">
                Compares measured quiz accuracy against estimated retention decay
              </p>
            </div>
            <Link to="/retention" className="btn btn-secondary btn-sm">
              Full Retention Report <ArrowRight size={14} />
            </Link>
          </div>
          {weakTopics.length === 0 ? (
            <div className="notice notice-info">
              <span>
                No topics currently flagged as high risk. Keep taking quizzes and refreshing
                predictions to monitor retention decay over time.
              </span>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Topic</th>
                    <th>Measured Quiz Avg</th>
                    <th>Est. Retention</th>
                    <th>Last Studied</th>
                    <th>Priority</th>
                  </tr>
                </thead>
                <tbody>
                  {weakTopics.slice(0, 6).map((item) => {
                    const prio = getPriorityMeta(item.recommended_priority);
                    const est = item.estimated_retention ?? item.baseline_retention;
                    return (
                      <tr key={item.topic_id}>
                        <td>
                          <div style={{ fontWeight: 600, color: '#f1f5f9' }}>{item.title}</div>
                          <div className="text-xs muted">{item.subject_name || 'Uncategorized'}</div>
                        </td>
                        <td>
                          <span
                            className="mono"
                            style={{ color: getScoreColor(item.avg_quiz_score), fontWeight: 600 }}
                          >
                            {item.avg_quiz_score != null ? formatPercent(item.avg_quiz_score) : 'No quiz'}
                          </span>
                        </td>
                        <td>
                          <div className="row" style={{ gap: 8 }}>
                            <span className="mono" style={{ fontWeight: 600, color: '#ddd6fe' }}>
                              {formatPercent(est)}
                            </span>
                            <RetentionBadge source={item.source || 'baseline'} />
                          </div>
                        </td>
                        <td className="text-xs muted">
                          {formatRelativeHours(item.hours_since_last_revision)}
                        </td>
                        <td>
                          <span className={`badge ${prio.className}`}>{prio.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
