import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock3,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Play,
  RefreshCw,
  BookOpen,
} from 'lucide-react';

import { api } from '../api/client';
import { Modal } from '../components/Modal';
import { useToast } from '../context/ToastContext';

const EMPTY_FORM = {
  title: '',
  topic_id: '',
  scheduled_start: '',
  duration: 60,
  description: '',
};

function toLocalDateTime(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  const pad = (number) => String(number).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(value) {
  if (!value) return 'Date unavailable';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Invalid date';

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatTime(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getSessionStart(session) {
  return session.planned_for || session.scheduled_start;
}

function getSessionEnd(session) {
  return session.scheduled_end;
}

function getDuration(session) {
  if (session.duration_minutes) return Number(session.duration_minutes);

  const start = new Date(getSessionStart(session));
  const end = new Date(getSessionEnd(session));

  return Math.max(0, Math.round((end - start) / 60000));
}

function getStatusClass(status) {
  if (status === 'completed') return 'completed';
  if (status === 'in_progress') return 'in-progress';
  if (status === 'cancelled') return 'cancelled';
  return 'planned';
}

export function PlannerPage() {
  const toast = useToast();

  const [sessions, setSessions] = useState([]);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(EMPTY_FORM);

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const [sessionResult, topicResult] = await Promise.all([
        api.listStudySessions(),
        api.listTopics(),
      ]);

      const sessionData = sessionResult?.data ?? sessionResult;
      const topicData = topicResult?.data ?? topicResult;

      setSessions(
        Array.isArray(sessionData?.sessions)
          ? sessionData.sessions
          : Array.isArray(sessionData)
            ? sessionData
            : []
      );

      setTopics(
        Array.isArray(topicData?.topics)
          ? topicData.topics
          : Array.isArray(topicData)
            ? topicData
            : []
      );
    } catch (error) {
      toast.error(error.message || 'Unable to load study planner');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredSessions = useMemo(() => {
    const result = filter === 'all'
      ? sessions
      : sessions.filter((session) => session.status === filter);

    return [...result].sort(
      (a, b) =>
        new Date(getSessionStart(a)) - new Date(getSessionStart(b))
    );
  }, [sessions, filter]);

  const stats = useMemo(() => ({
    total: sessions.length,
    planned: sessions.filter((s) => s.status === 'planned').length,
    completed: sessions.filter((s) => s.status === 'completed').length,
    minutes: sessions
      .filter((s) => s.status === 'completed')
      .reduce((sum, s) => sum + getDuration(s), 0),
  }), [sessions]);

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function openCreateModal() {
    const start = new Date();
    start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);

    setForm({
      ...EMPTY_FORM,
      scheduled_start: toLocalDateTime(start),
    });

    setModalOpen(true);
  }

  async function handleCreate(event) {
    event.preventDefault();

    if (!form.title.trim()) {
      toast.error('Enter a session title');
      return;
    }

    if (!form.scheduled_start) {
      toast.error('Choose a session date and time');
      return;
    }

    const start = new Date(form.scheduled_start);

    if (Number.isNaN(start.getTime())) {
      toast.error('Choose a valid date and time');
      return;
    }

    const duration = Number(form.duration);

    if (!Number.isFinite(duration) || duration < 15 || duration > 240) {
      toast.error('Duration must be between 15 and 240 minutes');
      return;
    }

    const end = new Date(start.getTime() + duration * 60000);

    setSaving(true);

    try {
      await api.createStudySession({
        title: form.title.trim(),
        topic_id: form.topic_id ? Number(form.topic_id) : null,
        description: form.description.trim() || null,
        scheduled_start: start.toISOString(),
        scheduled_end: end.toISOString(),
      });

      toast.success('Study session created successfully');
      setModalOpen(false);
      setForm(EMPTY_FORM);
      await loadData();
    } catch (error) {
      toast.error(error.message || 'Unable to create session');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(session, status) {
    try {
      await api.updateStudySession(session.id, { status });

      toast.success(
        status === 'completed'
          ? 'Study session completed'
          : status === 'in_progress'
            ? 'Study session started'
            : 'Session updated'
      );

      await loadData();
    } catch (error) {
      toast.error(error.message || 'Unable to update session');
    }
  }

  async function handleDelete(session) {
    const confirmed = window.confirm(
      `Delete the study session "${session.title}"?`
    );

    if (!confirmed) return;

    try {
      await api.deleteStudySession(session.id);
      toast.success('Study session deleted');
      await loadData();
    } catch (error) {
      toast.error(error.message || 'Unable to delete session');
    }
  }

  return (
    <div className="animate-in">
      <div className="row-between" style={{ gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
        <div>
          <h1>Study Planner</h1>
          <p className="muted">
            Plan your learning sessions and build consistent study habits.
          </p>
        </div>

        <button className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={17} />
          New Session
        </button>
      </div>

      <div className="grid-3" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="row" style={{ gap: 10 }}>
            <CalendarDays size={19} />
            <span className="muted text-sm">Total Sessions</span>
          </div>
          <h2 style={{ marginTop: 12 }}>{stats.total}</h2>
        </div>

        <div className="card">
          <div className="row" style={{ gap: 10 }}>
            <Circle size={19} />
            <span className="muted text-sm">Planned Sessions</span>
          </div>
          <h2 style={{ marginTop: 12 }}>{stats.planned}</h2>
        </div>

        <div className="card">
          <div className="row" style={{ gap: 10 }}>
            <CheckCircle2 size={19} />
            <span className="muted text-sm">Completed Minutes</span>
          </div>
          <h2 style={{ marginTop: 12 }}>{stats.minutes}</h2>
        </div>
      </div>

      <div className="card">
        <div className="row-between" style={{ gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
          <h2>Study Sessions</h2>

          <button
            className="btn btn-secondary"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        <div className="row wrap" style={{ marginBottom: 20 }}>
          {['all', 'planned', 'in_progress', 'completed', 'cancelled'].map((item) => (
            <button
              key={item}
              className={filter === item ? 'btn btn-primary' : 'btn btn-secondary'}
              onClick={() => setFilter(item)}
              style={{ textTransform: 'capitalize' }}
            >
              {item.replace('_', ' ')}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="muted" style={{ padding: 32, textAlign: 'center' }}>
            Loading your study sessions...
          </div>
        ) : filteredSessions.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center' }}>
            <CalendarDays size={36} style={{ marginBottom: 12, opacity: 0.5 }} />
            <h3>No study sessions found</h3>
            <p className="muted" style={{ marginTop: 8 }}>
              Create a session to start organizing your learning.
            </p>
            <button
              className="btn btn-primary"
              style={{ marginTop: 16 }}
              onClick={openCreateModal}
            >
              <Plus size={16} />
              Create Session
            </button>
          </div>
        ) : (
          <div className="col" style={{ gap: 12 }}>
            {filteredSessions.map((session) => (
              <div
                key={session.id}
                className="card"
                style={{
                  padding: 18,
                  borderLeft: '3px solid var(--accent-red, #dc2626)',
                }}
              >
                <div className="row-between" style={{ gap: 12, alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <h3>{session.title}</h3>

                    <div className="row wrap muted text-sm" style={{ marginTop: 10, gap: 14 }}>
                      <span className="row" style={{ gap: 5 }}>
                        <CalendarDays size={14} />
                        {formatDate(getSessionStart(session))}
                      </span>

                      <span className="row" style={{ gap: 5 }}>
                        <Clock3 size={14} />
                        {formatTime(getSessionStart(session))}
                        {' – '}
                        {formatTime(getSessionEnd(session))}
                      </span>

                      <span className="row" style={{ gap: 5 }}>
                        <BookOpen size={14} />
                        {getDuration(session)} minutes
                      </span>
                    </div>

                    {session.topic_title && (
                      <p className="muted text-sm" style={{ marginTop: 9 }}>
                        Topic: {session.topic_title}
                      </p>
                    )}

                    {session.description && (
                      <p className="muted text-sm" style={{ marginTop: 7 }}>
                        {session.description}
                      </p>
                    )}
                  </div>

                  <span
                    className={`badge ${getStatusClass(session.status)}`}
                    style={{ textTransform: 'capitalize', whiteSpace: 'nowrap' }}
                  >
                    {session.status?.replace('_', ' ')}
                  </span>
                </div>

                <div className="row wrap" style={{ marginTop: 16 }}>
                  {session.status === 'planned' && (
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleStatusChange(session, 'in_progress')}
                    >
                      <Play size={14} />
                      Start
                    </button>
                  )}

                  {['planned', 'in_progress'].includes(session.status) && (
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleStatusChange(session, 'completed')}
                    >
                      <CheckCircle2 size={14} />
                      Complete
                    </button>
                  )}

                  {session.status !== 'completed' && session.status !== 'cancelled' && (
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleStatusChange(session, 'cancelled')}
                    >
                      Cancel
                    </button>
                  )}

                  <button
                    className="btn btn-secondary"
                    onClick={() => handleDelete(session)}
                    style={{ marginLeft: 'auto' }}
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title="Create Study Session"
        subtitle="Schedule your next learning session."
      >
        <form onSubmit={handleCreate}>
          <div className="field">
            <label>Session Title *</label>
            <input
              className="input"
              value={form.title}
              onChange={(event) => updateForm('title', event.target.value)}
              placeholder="Example: SQL Practice"
              maxLength={200}
              required
            />
          </div>

          <div className="field">
            <label>Related Topic</label>
            <select
              className="select"
              value={form.topic_id}
              onChange={(event) => updateForm('topic_id', event.target.value)}
            >
              <option value="">General study session</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Date and Start Time *</label>
            <input
              className="input"
              type="datetime-local"
              value={form.scheduled_start}
              onChange={(event) => updateForm('scheduled_start', event.target.value)}
              required
            />
          </div>

          <div className="field">
            <label>Duration</label>
            <select
              className="select"
              value={form.duration}
              onChange={(event) => updateForm('duration', event.target.value)}
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>1 hour</option>
              <option value={90}>1 hour 30 minutes</option>
              <option value={120}>2 hours</option>
              <option value={180}>3 hours</option>
              <option value={240}>4 hours</option>
            </select>
          </div>

          <div className="field">
            <label>Description</label>
            <textarea
              className="textarea"
              value={form.description}
              onChange={(event) => updateForm('description', event.target.value)}
              placeholder="What do you want to accomplish?"
              rows={3}
              maxLength={2000}
            />
          </div>

          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Create Session'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}