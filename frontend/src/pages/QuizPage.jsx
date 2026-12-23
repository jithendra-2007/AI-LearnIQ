import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardCheck,
  Plus,
  Play,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  ArrowLeft,
  History,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { RetentionBadge } from '../components/RetentionBadge';
import {
  formatPercent,
  formatDateTime,
  formatDuration,
  getDifficultyLabel,
  getScoreColor,
} from '../utils/formatters';

const emptyQuestion = () => ({
  prompt: '',
  options: ['', '', '', ''],
  correct_option_index: 0,
  explanation: '',
});

export function QuizPage() {
  const toast = useToast();
  const [tab, setTab] = useState('quizzes');
  const [topics, setTopics] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Quiz builder
  const [createOpen, setCreateOpen] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [questionCount, setQuestionCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [quizForm, setQuizForm] = useState({
    topic_id: '',
    title: '',
    difficulty: 3,
    time_limit_seconds: 300,
    questions: [emptyQuestion()],
  });

  // Active quiz runner
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [elapsed, setElapsed] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const timerRef = useRef(null);

  const loadData = useCallback(async () => {
    try {
      const [topRes, qRes, attRes] = await Promise.all([
        api.listTopics(),
        api.listQuizzes(),
        api.listQuizAttempts(),
      ]);
      const tList = topRes.topics || [];
      setTopics(tList);
      setQuizzes(qRes.quizzes || []);
      setAttempts(attRes.attempts || []);
      setQuizForm((prev) => ({ ...prev, topic_id: prev.topic_id || tList[0]?.id || '' }));
    } catch (err) {
      toast.error(err.message || 'Failed to load quizzes.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!activeQuiz || result) {
      if (timerRef.current) clearInterval(timerRef.current);
      return undefined;
    }
    timerRef.current = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [activeQuiz, result]);

  const startQuiz = async (quizId) => {
    try {
      const res = await api.getQuiz(quizId);
      setActiveQuiz(res.quiz || res);
      setAnswers({});
      setElapsed(0);
      setResult(null);
    } catch (err) {
      toast.error(err.message || 'Failed to load quiz questions.');
    }
  };

  const handleSubmitAttempt = async () => {
    if (!activeQuiz) return;
    const unanswered = activeQuiz.questions.length - Object.keys(answers).length;
    if (
      unanswered > 0 &&
      !window.confirm(`You have ${unanswered} unanswered question(s). Submit anyway?`)
    ) {
      return;
    }
    setSubmitting(true);
    try {
      const formattedAnswers = activeQuiz.questions.map((q) => ({
        question_id: q.id,
        selected_option_index: answers[q.id] !== undefined ? Number(answers[q.id]) : -1,
      }));
      const res = await api.submitQuizAttempt(activeQuiz.id, {
        duration_seconds: Math.max(1, elapsed),
        answers: formattedAnswers,
      });
      setResult(res);
      toast.success(`Quiz graded: ${Math.round(res.attempt.score_percent)}% recorded!`);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not submit quiz attempt.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    try {
      const cleanedQuestions = quizForm.questions.map((q) => ({
        prompt: q.prompt.trim(),
        options: q.options.map((o) => o.trim()),
        correct_option_index: Number(q.correct_option_index),
        explanation: q.explanation.trim() || undefined,
      }));
      await api.createQuiz({
        topic_id: quizForm.topic_id,
        title: quizForm.title.trim(),
        difficulty: Number(quizForm.difficulty),
        time_limit_seconds: Number(quizForm.time_limit_seconds),
        questions: cleanedQuestions,
      });
      toast.success('Quiz created successfully.');
      setCreateOpen(false);
      setQuizForm({
        topic_id: topics[0]?.id || '',
        title: '',
        difficulty: 3,
        time_limit_seconds: 300,
        questions: [emptyQuestion()],
      });
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to create quiz. Check all question fields.');
    }
  };

  const handleDeleteQuiz = async (id, title) => {
    if (!window.confirm(`Delete quiz "${title}" and its attempt history?`)) return;
    try {
      await api.deleteQuiz(id);
      toast.success(`Deleted "${title}".`);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete quiz.');
    }
  };

  const updateQuestion = (idx, field, value) => {
    setQuizForm((prev) => {
      const copy = [...prev.questions];
      copy[idx] = { ...copy[idx], [field]: value };
      return { ...prev, questions: copy };
    });
  };

  const handleImportQuestions = () => {
    try {
      const imported = JSON.parse(importJson);

      if (!imported || !Array.isArray(imported.questions)) {
        throw new Error('JSON must contain a questions array.');
      }

      if (imported.questions.length === 0 || imported.questions.length > 50) {
        throw new Error('Import between 1 and 50 questions.');
      }

      const questions = imported.questions.map((q, index) => {
        if (
          typeof q.prompt !== 'string' ||
          !q.prompt.trim() ||
          !Array.isArray(q.options) ||
          q.options.length !== 4 ||
          q.options.some((option) => typeof option !== 'string' || !option.trim())
        ) {
          throw new Error(`Question ${index + 1} has invalid prompt or options.`);
        }

        const correctIndex = Number(q.correct_option_index);

        if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
          throw new Error(`Question ${index + 1} has an invalid correct option index.`);
        }

        return {
          prompt: q.prompt.trim(),
          options: q.options.map((option) => option.trim()),
          correct_option_index: correctIndex,
          explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
        };
      });

      const difficulty = Number(imported.difficulty ?? quizForm.difficulty);
      const timeLimit = Number(imported.time_limit_seconds ?? quizForm.time_limit_seconds);

      if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5) {
        throw new Error('Difficulty must be between 1 and 5.');
      }

      if (!Number.isInteger(timeLimit) || timeLimit < 60 || timeLimit > 3600) {
        throw new Error('Time limit must be between 60 and 3600 seconds.');
      }

      setQuizForm((prev) => ({
        ...prev,
        title: typeof imported.title === 'string' && imported.title.trim()
          ? imported.title.trim()
          : prev.title,
        difficulty,
        time_limit_seconds: timeLimit,
        questions,
      }));

      setImportJson('');
      toast.success(`${questions.length} questions imported successfully.`);
    } catch (error) {
      toast.error(error.message || 'Invalid JSON. Please check the format.');
    }
  };
  const handleGenerateQuiz = async () => {
  if (!quizForm.topic_id) {
    toast.error('Please select a topic first.');
    return;
  }

  setGenerating(true);

  try {
    const generated = await api.generateQuiz({
      topic_id: Number(quizForm.topic_id),
      question_count: Number(questionCount),
      difficulty: Number(quizForm.difficulty),
    });

    if (!generated.questions || generated.questions.length === 0) {
      throw new Error('No questions were generated.');
    }

    setQuizForm((prev) => ({
      ...prev,
      topic_id: String(generated.topic_id),
      title: generated.title,
      difficulty: generated.difficulty,
      time_limit_seconds: generated.time_limit_seconds,
      questions: generated.questions,
    }));

    toast.success(
      `${generated.questions.length} questions generated successfully!`
    );
  } catch (error) {
    toast.error(error.message || 'Quiz generation failed.');
  } finally {
    setGenerating(false);
  }
};
  const updateOption = (qIdx, optIdx, value) => {
    setQuizForm((prev) => {
      const copy = [...prev.questions];
      const opts = [...copy[qIdx].options];
      opts[optIdx] = value;
      copy[qIdx] = { ...copy[qIdx], options: opts };
      return { ...prev, questions: copy };
    });
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, display: 'flex', justifyContent: 'center' }}>
        <span className="spinner" />
      </div>
    );
  }

  // Active quiz runner view
  if (activeQuiz) {
    const attempt = result?.attempt;
    const feedbackByQ = {};
    (result?.feedback || []).forEach((f) => {
      feedbackByQ[f.question_id] = f;
    });

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="card card-highlight">
          <div className="row-between wrap">
            <div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingLeft: 0, marginBottom: 6 }}
                onClick={() => {
                  setActiveQuiz(null);
                  setResult(null);
                }}
              >
                <ArrowLeft size={14} /> Back to Quizzes
              </button>
              <h2 style={{ fontSize: 21 }}>{activeQuiz.title}</h2>
              <p className="muted text-xs" style={{ marginTop: 3 }}>
                {activeQuiz.topic_title} Â· {activeQuiz.questions.length} questions Â·{' '}
                {getDifficultyLabel(activeQuiz.difficulty)}
              </p>
            </div>
            <div className="row">
              <div className="badge badge-info mono" style={{ fontSize: 13, padding: '8px 12px' }}>
                <Clock size={14} />
                {formatDuration(elapsed)}
              </div>
              {!result && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSubmitAttempt}
                  disabled={submitting}
                >
                  {submitting ? 'Grading...' : 'Submit Quiz'}
                </button>
              )}
            </div>
          </div>
        </div>

        {result && (
          <div className="card animate-in" style={{ borderColor: 'var(--measured-border)' }}>
            <div className="row-between wrap">
              <div className="row" style={{ gap: 14 }}>
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    background: 'var(--measured-soft)',
                    border: '1px solid var(--measured-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#6ee7b7',
                  }}
                >
                  <Award size={28} />
                </div>
                <div>
                  <div className="row" style={{ gap: 8 }}>
                    <h3 style={{ fontSize: 22 }}>
                      Score: {formatPercent(attempt.score_percent)}
                    </h3>
                    <RetentionBadge source="measured" label="Measured Result" />
                  </div>
                  <p className="muted text-sm" style={{ marginTop: 3 }}>
                    {attempt.correct_count} of {attempt.total_questions} correct Â· Completed in{' '}
                    {formatDuration(attempt.duration_seconds)} Â· Retention forecast updated!
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => startQuiz(activeQuiz.id)}
              >
                Retake Quiz
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {activeQuiz.questions.map((q, idx) => {
            const fb = feedbackByQ[q.id];
            const selected = answers[q.id];
            return (
              <div key={q.id} className="card">
                <div className="row-between" style={{ marginBottom: 12 }}>
                  <span className="badge badge-neutral">Question {idx + 1}</span>
                  {fb &&
                    (fb.is_correct ? (
                      <span className="badge badge-measured">
                        <CheckCircle2 size={12} /> Correct
                      </span>
                    ) : (
                      <span className="badge badge-danger">
                        <XCircle size={12} /> Incorrect
                      </span>
                    ))}
                </div>
                <p style={{ fontSize: 15.5, fontWeight: 600, marginBottom: 14, color: '#f1f5f9' }}>
                  {q.prompt}
                </p>
                <div className="form-grid" style={{ gap: 9 }}>
                  {q.options.map((opt, optIdx) => {
                    const isPicked = Number(selected) === optIdx;
                    const isCorrect = fb && Number(fb.correct_option_index) === optIdx;
                    const isWrongPick = fb && isPicked && !isCorrect;

                    let border = 'var(--border-subtle)';
                    let bg = 'rgba(10,16,34,0.75)';
                    if (isCorrect) {
                      border = 'rgba(16,185,129,0.65)';
                      bg = 'rgba(16,185,129,0.12)';
                    } else if (isWrongPick) {
                      border = 'rgba(244,63,94,0.65)';
                      bg = 'rgba(244,63,94,0.12)';
                    } else if (isPicked) {
                      border = 'rgba(139,92,246,0.75)';
                      bg = 'rgba(139,92,246,0.16)';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={Boolean(result)}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        style={{
                          textAlign: 'left',
                          padding: '12px 14px',
                          borderRadius: 10,
                          border: `1px solid ${border}`,
                          background: bg,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          transition: 'all 150ms ease',
                        }}
                      >
                        <span
                          className="mono text-xs"
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            background: 'rgba(148,163,184,0.14)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span style={{ color: '#e2e8f0' }}>{opt}</span>
                      </button>
                    );
                  })}
                </div>
                {fb?.explanation && (
                  <div className="notice notice-info" style={{ marginTop: 12 }}>
                    <span>
                      <strong>Explanation:</strong> {fb.explanation}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <div className="row-between wrap">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${tab === 'quizzes' ? 'active' : ''}`}
              onClick={() => setTab('quizzes')}
            >
              My Quizzes ({quizzes.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'history' ? 'active' : ''}`}
              onClick={() => setTab('history')}
            >
              <History size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
              Attempt History ({attempts.length})
            </button>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (topics.length === 0) {
                toast.info('Create a topic first before building a quiz.');
                return;
              }
              setCreateOpen(true);
            }}
          >
            <Plus size={15} /> Create Quiz
          </button>
        </div>
      </div>

      {tab === 'quizzes' ? (
        quizzes.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={ClipboardCheck}
              title="No quizzes created yet"
              description="Build interactive multiple-choice quizzes linked to your topics. Every attempt records real measured accuracy and updates your retention prediction."
              action={
                topics.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setCreateOpen(true)}
                  >
                    <Plus size={15} /> Create First Quiz
                  </button>
                )
              }
            />
          </div>
        ) : (
          <div className="grid-3">
            {quizzes.map((quiz) => (
              <div key={quiz.id} className="card card-interactive animate-in">
                <div className="row-between" style={{ marginBottom: 10 }}>
                  <span className="badge badge-info">{quiz.topic_title || 'Topic'}</span>
                  <button
                    type="button"
                    className="btn-ghost btn-icon"
                    aria-label={`Delete ${quiz.title}`}
                    onClick={() => handleDeleteQuiz(quiz.id, quiz.title)}
                  >
                    <Trash2 size={15} color="#94a3b8" />
                  </button>
                </div>
                <h3 style={{ fontSize: 16.5, marginBottom: 6 }}>{quiz.title}</h3>
                <div className="row wrap text-xs muted" style={{ gap: 10, marginBottom: 14 }}>
                  <span>{quiz.question_count || 0} questions</span>
                  <span>Â· {getDifficultyLabel(quiz.difficulty)}</span>
                  <span>Â· {quiz.attempt_count || 0} attempts</span>
                </div>
                <div className="row-between" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                  <div>
                    <div className="text-xs muted">Best Score</div>
                    <div
  className="mono"
  style={{
    fontWeight: 700,
    color: getScoreColor(quiz.best_score),
  }}
>
  {quiz.best_score != null ? formatPercent(quiz.best_score) : '—'}
</div>
</div>
<button
  type="button"
  className="btn btn-primary btn-sm"
  onClick={() => startQuiz(quiz.id)}
>
  <Play size={13} /> Start Quiz
</button>
</div>
</div>
))}
</div>
)
) : (
<div className="card">
  <div className="card-header">
    <div>
      <h3 className="card-title">Recorded Quiz Attempts</h3>
      <p className="card-subtitle">
        Immutable log of measured student performance
      </p>
    </div>
    <RetentionBadge source="measured" />
  </div>
  {attempts.length === 0 ? (
    <EmptyState
      icon={History}
      title="No quiz attempts recorded"
      description="Once you complete a quiz, every score, duration, and timestamp will appear here."
    />
  ) : (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Quiz</th>
            <th>Topic</th>
            <th>Measured Score</th>
            <th>Correct</th>
            <th>Duration</th>
            <th>Completed</th>
          </tr>
        </thead>
        <tbody>
          {attempts.map((a) => (
            <tr key={a.id}>
              <td style={{ fontWeight: 600, color: '#f1f5f9' }}>
                {a.quiz_title}
              </td>
              <td>{a.topic_title}</td>
              <td>
                <span
                  className="mono"
                  style={{
                    fontWeight: 700,
                    color: getScoreColor(a.score_percent),
                  }}
                >
                  {formatPercent(a.score_percent)}
                </span>
              </td>
              <td className="mono">
                {a.correct_count}/{a.total_questions}
              </td>
              <td className="mono text-xs">
                {formatDuration(a.duration_seconds)}
              </td>
              <td className="text-xs muted">
                {formatDateTime(a.completed_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )}
</div>
)}

<Modal
  open={createOpen}
  onClose={() => setCreateOpen(false)}
  title="Build Interactive Quiz"
  subtitle="Add 1 or more multiple-choice questions to assess recall"
  large
>
  <form onSubmit={handleCreateQuiz} className="form-grid">
    <div className="form-row">
      <div className="field">
        <label htmlFor="quiz_topic">Topic</label>
        <select
          id="quiz_topic"
          className="select"
          value={quizForm.topic_id}
          onChange={(e) =>
            setQuizForm((p) => ({ ...p, topic_id: e.target.value }))
          }
          required
        >
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="quiz_title">Quiz Title</label>
        <input
          id="quiz_title"
          className="input"
          placeholder="e.g. DP State Transitions Check"
          value={quizForm.title}
          onChange={(e) =>
            setQuizForm((p) => ({ ...p, title: e.target.value }))
          }
          required
        />
      </div>
    </div>

    <div className="form-row">
      <div className="field">
        <label htmlFor="quiz_diff">Difficulty</label>
        <select
          id="quiz_diff"
          className="select"
          value={quizForm.difficulty}
          onChange={(e) =>
            setQuizForm((p) => ({ ...p, difficulty: e.target.value }))
          }
        >
          <option value={1}>1 — Foundational</option>
          <option value={2}>2 — Easy</option>
          <option value={3}>3 — Intermediate</option>
          <option value={4}>4 — Challenging</option>
          <option value={5}>5 — Advanced</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="quiz_time">Time Limit (seconds)</label>
        <input
          id="quiz_time"
          type="number"
          min={60}
          max={3600}
          className="input"
          value={quizForm.time_limit_seconds}
          onChange={(e) =>
            setQuizForm((p) => ({
              ...p,
              time_limit_seconds: e.target.value,
            }))
          }
        />
      </div>
    </div>

    <div className="divider" />

    <div className="card" style={{ padding: 14 }}>
      <h3 style={{ fontSize: 15, marginBottom: 6 }}>
        Import questions from ChatGPT
      </h3>
      <p className="muted text-xs" style={{ marginBottom: 10 }}>
        Paste quiz JSON generated by ChatGPT to fill this quiz automatically.
      </p>
      <textarea
        className="textarea"
        rows={6}
        placeholder="Paste quiz JSON here..."
        value={importJson}
        onChange={(e) => setImportJson(e.target.value)}
      />
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        style={{ marginTop: 10 }}
        onClick={handleImportQuestions}
        disabled={!importJson.trim()}
      >
        Import Questions
      </button>
    </div>

    {quizForm.questions.map((q, qIdx) => (
      <div
        key={qIdx}
        style={{
          padding: 14,
          borderRadius: 12,
          background: 'rgba(10,16,34,0.65)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div className="row-between">
          <span className="badge badge-neutral">
            Question {qIdx + 1}
          </span>
          {quizForm.questions.length > 1 && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() =>
                setQuizForm((p) => ({
                  ...p,
                  questions: p.questions.filter((_, i) => i !== qIdx),
                }))
              }
            >
              Remove
            </button>
          )}
        </div>
        <input
          className="input"
          placeholder="Enter question prompt..."
          value={q.prompt}
          onChange={(e) =>
            updateQuestion(qIdx, 'prompt', e.target.value)
          }
          required
        />
        <div className="form-row">
          {q.options.map((opt, optIdx) => (
            <div key={optIdx} className="row" style={{ gap: 6 }}>
              <input
                type="radio"
                name={`correct-${qIdx}`}
                checked={Number(q.correct_option_index) === optIdx}
                onChange={() =>
                  updateQuestion(qIdx, 'correct_option_index', optIdx)
                }
                title="Mark as correct option"
              />
              <input
                className="input"
                placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                value={opt}
                onChange={(e) =>
                  updateOption(qIdx, optIdx, e.target.value)
                }
                required
              />
            </div>
          ))}
        </div>
        <input
          className="input"
          placeholder="Explanation shown after submission (optional)"
          value={q.explanation}
          onChange={(e) =>
            updateQuestion(qIdx, 'explanation', e.target.value)
          }
        />
      </div>
    ))}

    <div className="row-between wrap" style={{ marginTop: 6 }}>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() =>
          setQuizForm((p) => ({
            ...p,
            questions: [...p.questions, emptyQuestion()],
          }))
        }
      >
        <Plus size={14} /> Add Question
      </button>
      <div className="row">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setCreateOpen(false)}
        >
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Save Quiz
        </button>
      </div>
    </div>
  </form>
</Modal>
</div>
);
}