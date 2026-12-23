import { useCallback, useEffect, useState } from 'react';
import {
  BrainCircuit,
  RefreshCw,
  AlertTriangle,
  Clock,
  Target,
  BookOpen,
  TrendingDown,
  CalendarClock,
  Sparkles,
} from 'lucide-react';

import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { MetricCard } from '../components/MetricCard';
import { RetentionBadge } from '../components/RetentionBadge';
import { EmptyState } from '../components/EmptyState';
import {
  formatPercent,
  formatDateTime,
  formatRelativeHours,
  getPriorityMeta,
} from '../utils/formatters';

export function RetentionPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [weakTopics, setWeakTopics] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [modelInfo, setModelInfo] = useState(null);

  const loadRetention = useCallback(async () => {
    setError('');

    try {
      const [overviewRes, weakRes, recommendationRes, modelRes] =
        await Promise.all([
          api.getPredictionsOverview(),
          api.getWeakTopics(),
          api.getRecommendations(),
          api.getModelInfo(),
        ]);

      setOverview(overviewRes);
      setWeakTopics(weakRes.topics || []);
      setRecommendations(recommendationRes.recommendations || []);
      setModelInfo(modelRes.model_info || null);
    } catch (err) {
      setError(err.message || 'Failed to load retention data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRetention();
  }, [loadRetention]);

  const handleRefresh = async () => {
    setRefreshing(true);

    try {
      const result = await api.refreshPredictions();

      toast.success(
        result.message || 'Retention predictions refreshed successfully.'
      );

      await loadRetention();
    } catch (err) {
      toast.error(err.message || 'Could not refresh retention predictions.');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center' }}>
        <div className="row" style={{ justifyContent: 'center' }}>
          <span className="spinner" />
          <span className="muted">Analyzing your learning retention...</span>
        </div>
      </div>
    );
  }

  const totalTopics = overview?.total_topics || 0;
  const studiedTopics = overview?.studied_topics || 0;
  const averageRetention = overview?.average_retention;
  const dueTopics = overview?.topics_due_for_revision || 0;

  const source = modelInfo?.source || 'baseline';
  const isTrained = modelInfo?.is_trained === true;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>

      {/* Page heading */}
      <div className="row-between wrap">
        <div>
          <div className="row" style={{ marginBottom: 7 }}>
            <BrainCircuit size={22} />
            <h2 style={{ fontSize: 23 }}>Knowledge Retention</h2>
          </div>
          <p className="muted text-sm">
            Understand what you remember and what needs revision.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleRefresh}
          disabled={refreshing || totalTopics === 0}
        >
          <RefreshCw
            size={15}
            className={refreshing ? 'spin' : ''}
          />
          {refreshing ? 'Refreshing...' : 'Refresh Predictions'}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="notice notice-danger">
          <AlertTriangle size={17} />
          <span>{error}</span>
        </div>
      )}

      {/* Model information */}
      <div className="card card-highlight">
        <div className="row-between wrap">
          <div className="row">
            <Sparkles size={20} />
            <div>
              <h3 style={{ fontSize: 15 }}>Prediction Engine</h3>
              <p className="muted text-sm">
                {modelInfo?.description ||
                  'Retention estimates based on your learning activity.'}
              </p>
            </div>
          </div>

          <RetentionBadge
            source={source}
            label={
              isTrained
                ? 'Trained ML Model'
                : 'Ebbinghaus Baseline'
            }
          />
        </div>

        {!isTrained && (
          <p className="muted text-xs" style={{ marginTop: 12 }}>
            These are mathematical baseline estimates, not predictions from
            a trained machine-learning model.
          </p>
        )}
      </div>

      {/* Overview cards */}
      <div className="kpi-grid">
        <MetricCard
          label="Total Topics"
          value={totalTopics}
          subtext="Topics in your library"
          icon={BookOpen}
          source="measured"
        />

        <MetricCard
          label="Studied Topics"
          value={studiedTopics}
          subtext="Topics with learning activity"
          icon={Target}
          source="measured"
        />

        <MetricCard
          label="Average Retention"
          value={
            averageRetention != null
              ? formatPercent(averageRetention)
              : '—'
          }
          subtext="Across studied topics"
          icon={TrendingDown}
          source="baseline"
        />

        <MetricCard
          label="Due for Revision"
          value={dueTopics}
          subtext="Topics at or below revision threshold"
          icon={CalendarClock}
          source="baseline"
        />
      </div>

      {/* Learning activity notice */}
      {studiedTopics === 0 && (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title="No learning activity yet"
            description="Complete a quiz or finish a study session linked to a topic. Retention estimates will appear after your first learning activity."
          />
        </div>
      )}

      {/* Weak topics */}
      <div className="card">
        <div className="row-between wrap" style={{ marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: 17 }}>Topics Needing Attention</h3>
            <p className="muted text-sm">
              Topics that need revision or have no recorded activity.
            </p>
          </div>
          <span className="badge badge-neutral">
            {weakTopics.length} topics
          </span>
        </div>

        {weakTopics.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No weak topics detected"
            description="Your topics are not currently flagged for revision."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {weakTopics.map((topic) => {
              const priority = getPriorityMeta(
                topic.recommended_priority || 'medium'
              );

              const retention = topic.estimated_retention;

              return (
                <div
                  key={topic.topic_id}
                  className="card"
                  style={{
                    padding: 16,
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div className="row-between wrap">
                    <div>
                      <h4 style={{ fontSize: 15 }}>
                        {topic.title}
                      </h4>
                      <p className="muted text-xs">
                        {topic.subject_name || 'Unknown subject'}
                      </p>
                    </div>

                    <span className={`badge ${priority.className}`}>
                      {priority.label} priority
                    </span>
                  </div>

                  <div
                    className="row-between wrap"
                    style={{ marginTop: 14 }}
                  >
                    <div>
                      <span className="muted text-xs">
                        Estimated retention
                      </span>
                      <div style={{ fontWeight: 700, marginTop: 3 }}>
                        {retention != null
                          ? formatPercent(retention)
                          : 'Not measured yet'}
                      </div>
                    </div>

                    <div>
                      <span className="muted text-xs">
                        Average quiz score
                      </span>
                      <div style={{ fontWeight: 700, marginTop: 3 }}>
                        {topic.avg_quiz_score != null
                          ? formatPercent(topic.avg_quiz_score)
                          : 'No quiz data'}
                      </div>
                    </div>

                    <div>
                      <span className="muted text-xs">
                        Revision activities
                      </span>
                      <div style={{ fontWeight: 700, marginTop: 3 }}>
                        {Number(topic.revision_count || 0)}
                      </div>
                    </div>
                  </div>

                  {retention != null && (
                    <div
                      className="progress-track"
                      style={{ marginTop: 13 }}
                    >
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, Number(retention))
                          )}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recommendations */}
      <div className="card">
        <div style={{ marginBottom: 16 }}>
          <div className="row">
            <Clock size={19} />
            <h3 style={{ fontSize: 17 }}>Revision Recommendations</h3>
          </div>
          <p className="muted text-sm">
            Suggested topics to revise based on your learning history.
          </p>
        </div>

        {recommendations.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No recommendations available"
            description="Complete some learning activities to receive revision recommendations."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {recommendations.map((item) => {
              const priority = getPriorityMeta(item.priority || 'medium');

              return (
                <div
                  key={item.topic_id}
                  className="row-between wrap"
                  style={{
                    padding: 14,
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h4 style={{ fontSize: 14 }}>
                      {item.topic_title}
                    </h4>
                    <p className="muted text-xs">
                      {item.subject_name}
                    </p>
                    <p className="text-sm" style={{ marginTop: 7 }}>
                      {item.reason}
                    </p>
                    <p className="muted text-xs" style={{ marginTop: 5 }}>
                      Last studied: {item.last_studied_at
                        ? formatDateTime(item.last_studied_at)
                        : 'No activity recorded'}
                    </p>
                  </div>

                  <span className={`badge ${priority.className}`}>
                    {priority.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}