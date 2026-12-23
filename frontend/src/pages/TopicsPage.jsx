import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  BookOpenCheck,
  FolderPlus,
  Trash2,
  FileText,
  ExternalLink,
  CheckCircle2,
  Circle,
  Search,
  Layers,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import {
  formatPercent,
  formatDate,
  getDifficultyLabel,
  getScoreColor,
} from '../utils/formatters';

const SUBJECT_COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#22d3ee', '#f59e0b', '#f43f5e'];

export function TopicsPage() {
  const toast = useToast();
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [subjectModal, setSubjectModal] = useState(false);
  const [topicModal, setTopicModal] = useState(false);
  const [materialsTopic, setMaterialsTopic] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);

  const [subjectForm, setSubjectForm] = useState({
    name: '',
    color: SUBJECT_COLORS[0],
    description: '',
  });
  const [topicForm, setTopicForm] = useState({
    subject_id: '',
    title: '',
    description: '',
    difficulty: 3,
    estimated_minutes: 45,
    target_mastery: 85,
  });
  const [materialForm, setMaterialForm] = useState({
    title: '',
    material_type: 'note',
    content: '',
    resource_url: '',
  });

  const loadData = useCallback(async () => {
    try {
      const [subRes, topRes] = await Promise.all([api.listSubjects(), api.listTopics()]);
      const subs = subRes.subjects || [];
      setSubjects(subs);
      setTopics(topRes.topics || []);
      setTopicForm((prev) => ({
        ...prev,
        subject_id: prev.subject_id || subs[0]?.id || '',
      }));
    } catch (err) {
      toast.error(err.message || 'Failed to load subjects and topics.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openMaterials = async (topic) => {
    setMaterialsTopic(topic);
    setMaterialsLoading(true);
    try {
      const res = await api.listMaterials(topic.id);
      setMaterials(res.materials || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load learning materials.');
    } finally {
      setMaterialsLoading(false);
    }
  };

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    try {
      const created = await api.createSubject(subjectForm);
      const subject = created.subject || created;
      toast.success(`Subject "${subject.name}" created.`);
      setSubjectForm({ name: '', color: SUBJECT_COLORS[0], description: '' });
      setSubjectModal(false);
      await loadData();
      setTopicForm((prev) => ({ ...prev, subject_id: subject.id }));
    } catch (err) {
      toast.error(err.message || 'Could not create subject.');
    }
  };

  const handleDeleteSubject = async (id, name) => {
    if (!window.confirm(`Delete subject "${name}" and its topics?`)) return;
    try {
      await api.deleteSubject(id);
      toast.success(`Deleted "${name}".`);
      if (selectedSubject === id) setSelectedSubject('all');
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not delete subject.');
    }
  };

  const handleCreateTopic = async (e) => {
    e.preventDefault();
    try {
      await api.createTopic({
        ...topicForm,
        difficulty: Number(topicForm.difficulty),
        estimated_minutes: Number(topicForm.estimated_minutes),
        target_mastery: Number(topicForm.target_mastery),
      });
      toast.success('Topic added successfully.');
      setTopicForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        difficulty: 3,
        estimated_minutes: 45,
        target_mastery: 85,
      }));
      setTopicModal(false);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not create topic.');
    }
  };

  const handleDeleteTopic = async (id, title) => {
    if (!window.confirm(`Delete topic "${title}"?`)) return;
    try {
      await api.deleteTopic(id);
      toast.success(`Deleted "${title}".`);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not delete topic.');
    }
  };

  const handleCreateMaterial = async (e) => {
    e.preventDefault();
    if (!materialsTopic) return;
    try {
      const payload = {
        title: materialForm.title.trim(),
        material_type: materialForm.material_type,
        content: materialForm.content.trim() || undefined,
        resource_url: materialForm.resource_url.trim() || undefined,
      };
      await api.createMaterial(materialsTopic.id, payload);
      setMaterialForm({ title: '', material_type: 'note', content: '', resource_url: '' });
      toast.success('Learning material added.');
      const res = await api.listMaterials(materialsTopic.id);
      setMaterials(res.materials || []);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not add material.');
    }
  };

  const handleToggleMaterial = async (m) => {
    try {
      await api.updateMaterial(m.id, { is_completed: !m.is_completed });
      const res = await api.listMaterials(materialsTopic.id);
      setMaterials(res.materials || []);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to update material.');
    }
  };

  const handleDeleteMaterial = async (id) => {
    try {
      await api.deleteMaterial(id);
      const res = await api.listMaterials(materialsTopic.id);
      setMaterials(res.materials || []);
      toast.success('Material removed.');
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete material.');
    }
  };

  const filteredTopics = topics.filter((t) => {
    const matchSub = selectedSubject === 'all' || t.subject_id === selectedSubject;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      t.title.toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q) ||
      (t.subject_name || '').toLowerCase().includes(q);
    return matchSub && matchQ;
  });

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, display: 'flex', justifyContent: 'center' }}>
        <span className="spinner" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Action Header */}
      <div className="card">
        <div className="row-between wrap">
          <div className="row wrap" style={{ flex: 1, minWidth: 220 }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: 340 }}>
              <Search
                size={15}
                color="#64748b"
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                className="input"
                style={{ paddingLeft: 36 }}
                placeholder="Search topics or subjects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="select"
              style={{ width: 'auto', minWidth: 180 }}
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
            >
              <option value="all">All Subjects ({subjects.length})</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="row wrap">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSubjectModal(true)}
            >
              <FolderPlus size={15} />
              New Subject
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (subjects.length === 0) {
                  toast.info('Create a subject first, then add topics under it.');
                  setSubjectModal(true);
                  return;
                }
                setTopicModal(true);
              }}
            >
              <Plus size={15} />
              New Topic
            </button>
          </div>
        </div>
      </div>

      {/* Subject Pills */}
      {subjects.length > 0 && (
        <div className="row wrap" style={{ gap: 10 }}>
          {subjects.map((s) => (
            <div
              key={s.id}
              className="row"
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                background:
                  selectedSubject === s.id ? 'rgba(139, 92, 246, 0.22)' : 'var(--bg-surface)',
                border: `1px solid ${
                  selectedSubject === s.id ? 'rgba(139, 92, 246, 0.5)' : 'var(--border-subtle)'
                }`,
                gap: 8,
              }}
            >
              <button
                type="button"
                className="row"
                style={{ gap: 7, fontSize: 13, fontWeight: 600 }}
                onClick={() => setSelectedSubject(selectedSubject === s.id ? 'all' : s.id)}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: s.color || '#8b5cf6',
                  }}
                />
                {s.name}
                <span className="muted text-xs">({s.topic_count || 0})</span>
              </button>
              <button
                type="button"
                aria-label={`Delete ${s.name}`}
                onClick={() => handleDeleteSubject(s.id, s.name)}
                style={{ color: '#64748b', display: 'flex' }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Topics Grid */}
      {filteredTopics.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Layers}
            title={topics.length === 0 ? 'No topics yet' : 'No matching topics'}
            description={
              topics.length === 0
                ? 'Start by creating a subject (e.g., Data Structures, Machine Learning, Calculus) and adding the topics you want to master.'
                : 'Try clearing your search or selecting a different subject filter.'
            }
            action={
              topics.length === 0 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setSubjectModal(true)}
                >
                  <FolderPlus size={15} /> Create First Subject
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid-3">
          {filteredTopics.map((topic) => (
            <div key={topic.id} className="card card-interactive animate-in">
              <div className="row-between" style={{ marginBottom: 10 }}>
                <span
                  className="badge badge-neutral"
                  style={{
                    borderColor: `${topic.subject_color || '#8b5cf6'}55`,
                    color: '#e2e8f0',
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: topic.subject_color || '#8b5cf6',
                    }}
                  />
                  {topic.subject_name || 'Subject'}
                </span>
                <button
                  type="button"
                  className="btn-ghost btn-icon"
                  aria-label={`Delete ${topic.title}`}
                  onClick={() => handleDeleteTopic(topic.id, topic.title)}
                >
                  <Trash2 size={15} color="#94a3b8" />
                </button>
              </div>

              <h3 style={{ fontSize: 16.5, marginBottom: 6 }}>{topic.title}</h3>
              <p className="muted text-xs" style={{ minHeight: 34, marginBottom: 14 }}>
                {topic.description || 'No description added.'}
              </p>

              <div className="row wrap" style={{ gap: 6, marginBottom: 14 }}>
                <span className="badge badge-info">{getDifficultyLabel(topic.difficulty)}</span>
                <span className="badge badge-neutral">{topic.estimated_minutes} min</span>
                <span className="badge badge-neutral">{topic.revision_count || 0} rev</span>
              </div>

              <div style={{ marginBottom: 14 }}>
                <div className="row-between text-xs" style={{ marginBottom: 5 }}>
                  <span className="muted">Measured Quiz Avg</span>
                  <span
                    className="mono"
                    style={{ fontWeight: 700, color: getScoreColor(topic.avg_quiz_score) }}
                  >
                    {topic.avg_quiz_score != null ? formatPercent(topic.avg_quiz_score) : 'No quiz'}
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(100, Math.max(0, Number(topic.avg_quiz_score || 0)))}%`,
                      background: getScoreColor(topic.avg_quiz_score),
                    }}
                  />
                </div>
              </div>

              <div className="row-between" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                <span className="text-xs muted">
                  Last: {formatDate(topic.last_studied_at, 'Not studied')}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openMaterials(topic)}
                >
                  <FileText size={13} />
                  Materials ({topic.material_count || 0})
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Subject Modal */}
      <Modal
        open={subjectModal}
        onClose={() => setSubjectModal(false)}
        title="Create Subject"
        subtitle="Group related topics and quizzes together"
      >
        <form onSubmit={handleCreateSubject} className="form-grid">
          <div className="field">
            <label htmlFor="subject_name">Subject Name</label>
            <input
              id="subject_name"
              className="input"
              placeholder="e.g. Data Structures & Algorithms"
              value={subjectForm.name}
              onChange={(e) => setSubjectForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="field">
            <label>Accent Color</label>
            <div className="row" style={{ gap: 10 }}>
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSubjectForm((p) => ({ ...p, color: c }))}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: c,
                    outline: subjectForm.color === c ? '2px solid #fff' : 'none',
                    outlineOffset: 2,
                  }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="subject_desc">Description (optional)</label>
            <textarea
              id="subject_desc"
              className="textarea"
              placeholder="Core course objectives or exam scope"
              value={subjectForm.description}
              onChange={(e) => setSubjectForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSubjectModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create Subject
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Topic Modal */}
      <Modal
        open={topicModal}
        onClose={() => setTopicModal(false)}
        title="Create Learning Topic"
        subtitle="Difficulty and study time feed directly into retention forecasting"
      >
        <form onSubmit={handleCreateTopic} className="form-grid">
          <div className="field">
            <label htmlFor="topic_subject">Subject</label>
            <select
              id="topic_subject"
              className="select"
              value={topicForm.subject_id}
              onChange={(e) => setTopicForm((p) => ({ ...p, subject_id: e.target.value }))}
              required
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="topic_title">Topic Title</label>
            <input
              id="topic_title"
              className="input"
              placeholder="e.g. Dynamic Programming"
              value={topicForm.title}
              onChange={(e) => setTopicForm((p) => ({ ...p, title: e.target.value }))}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="topic_desc">Description (optional)</label>
            <textarea
              id="topic_desc"
              className="textarea"
              placeholder="Key subtopics or learning outcomes"
              value={topicForm.description}
              onChange={(e) => setTopicForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="topic_diff">Difficulty (1–5)</label>
              <select
                id="topic_diff"
                className="select"
                value={topicForm.difficulty}
                onChange={(e) => setTopicForm((p) => ({ ...p, difficulty: e.target.value }))}
              >
                <option value={1}>1 — Foundational</option>
                <option value={2}>2 — Easy</option>
                <option value={3}>3 — Intermediate</option>
                <option value={4}>4 — Challenging</option>
                <option value={5}>5 — Advanced</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="topic_mins">Est. Study Minutes</label>
              <input
                id="topic_mins"
                type="number"
                min={5}
                max={480}
                className="input"
                value={topicForm.estimated_minutes}
                onChange={(e) => setTopicForm((p) => ({ ...p, estimated_minutes: e.target.value }))}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="topic_mastery">Target Mastery ({topicForm.target_mastery}%)</label>
            <input
              id="topic_mastery"
              type="range"
              min={50}
              max={100}
              value={topicForm.target_mastery}
              onChange={(e) => setTopicForm((p) => ({ ...p, target_mastery: e.target.value }))}
            />
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setTopicModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add Topic
            </button>
          </div>
        </form>
      </Modal>

      {/* Materials Modal */}
      <Modal
        open={Boolean(materialsTopic)}
        onClose={() => setMaterialsTopic(null)}
        title={`Materials · ${materialsTopic?.title || ''}`}
        subtitle="Track notes, articles, videos, and summaries for this topic"
        large
      >
        <form onSubmit={handleCreateMaterial} className="form-grid" style={{ marginBottom: 18 }}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="mat_title">Material Title</label>
              <input
                id="mat_title"
                className="input"
                placeholder="e.g. Memoization Cheat Sheet"
                value={materialForm.title}
                onChange={(e) => setMaterialForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="mat_type">Type</label>
              <select
                id="mat_type"
                className="select"
                value={materialForm.material_type}
                onChange={(e) => setMaterialForm((p) => ({ ...p, material_type: e.target.value }))}
              >
                <option value="note">Study Note</option>
                <option value="summary">Summary</option>
                <option value="article">Article</option>
                <option value="video">Video</option>
                <option value="link">Resource Link</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="mat_url">Resource URL (optional)</label>
            <input
              id="mat_url"
              type="url"
              className="input"
              placeholder="https://..."
              value={materialForm.resource_url}
              onChange={(e) => setMaterialForm((p) => ({ ...p, resource_url: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="mat_content">Notes / Key Takeaways (optional)</label>
            <textarea
              id="mat_content"
              className="textarea"
              placeholder="Write concise active-recall prompts or summary notes..."
              value={materialForm.content}
              onChange={(e) => setMaterialForm((p) => ({ ...p, content: e.target.value }))}
            />
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={14} /> Add Material
            </button>
          </div>
        </form>

        <div className="divider" />

        {materialsLoading ? (
          <div style={{ padding: 24, display: 'flex', justifyContent: 'center' }}>
            <span className="spinner" />
          </div>
        ) : materials.length === 0 ? (
          <EmptyState
            icon={BookOpenCheck}
            title="No materials attached yet"
            description="Add study notes, links, or summaries above to build a focused revision hub."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {materials.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: 13,
                  borderRadius: 12,
                  background: 'rgba(10,16,34,0.75)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  gap: 12,
                  alignItems: 'flex-start',
                }}
              >
                <button
                  type="button"
                  onClick={() => handleToggleMaterial(m)}
                  aria-label="Toggle completed"
                  style={{ marginTop: 2, color: m.is_completed ? '#10b981' : '#64748b' }}
                >
                  {m.is_completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row wrap" style={{ gap: 8 }}>
                    <span
                      style={{
                        fontWeight: 600,
                        textDecoration: m.is_completed ? 'line-through' : 'none',
                        color: m.is_completed ? 'var(--text-muted)' : 'var(--text-primary)',
                      }}
                    >
                      {m.title}
                    </span>
                    <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                      {m.material_type}
                    </span>
                  </div>
                  {m.content && (
                    <p className="muted text-xs" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>
                      {m.content}
                    </p>
                  )}
                  {m.resource_url && (
                    <a
                      href={m.resource_url}
                      target="_blank"
                      rel="noreferrer"
                      className="row text-xs"
                      style={{ gap: 4, marginTop: 6, width: 'fit-content' }}
                    >
                      Open resource <ExternalLink size={12} />
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-icon"
                  onClick={() => handleDeleteMaterial(m.id)}
                  aria-label={`Delete ${m.title}`}
                >
                  <Trash2 size={14} color="#94a3b8" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
