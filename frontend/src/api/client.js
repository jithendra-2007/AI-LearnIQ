const TOKEN_KEY = 'ai_learniq_token';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');
export const USE_LOCAL_ADAPTER = import.meta.env.VITE_USE_LOCAL_ADAPTER === 'true';

export class ApiError extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, { method = 'GET', body, params } = {}) {
  let url = `${API_BASE_URL}${path}`;

  if (params) {
    const qs = new URLSearchParams();

    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.append(k, String(v));
      }
    });

    const str = qs.toString();
    if (str) url += `?${str}`;
  }

  const headers = { Accept: 'application/json' };
  const token = getStoredToken();

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;

  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the AI LearnIQ API server. Please ensure the backend is running.',
      0,
    );
  }

  const text = await response.text();
  let data = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    const message =
      data?.error?.message ||
      data?.message ||
      `Request failed (${response.status})`;

    throw new ApiError(
      message,
      response.status,
      data?.error?.details || data?.details || null,
    );
  }

  return data?.data !== undefined ? data.data : data;
}

export const api = {
  // Authentication
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: payload }),

  login: (payload) =>
    request('/auth/login', { method: 'POST', body: payload }),

  getMe: () => request('/auth/me'),

  updateMe: (payload) =>
    request('/auth/me', { method: 'PATCH', body: payload }),

  // Subjects
  listSubjects: () => request('/subjects'),

  createSubject: (payload) =>
    request('/subjects', { method: 'POST', body: payload }),

  updateSubject: (id, payload) =>
    request(`/subjects/${id}`, { method: 'PATCH', body: payload }),

  deleteSubject: (id) =>
    request(`/subjects/${id}`, { method: 'DELETE' }),

  // Topics
  listTopics: (params) =>
    request('/topics', { params }),

  getTopic: (id) =>
    request(`/topics/${id}`),

  createTopic: (payload) =>
    request('/topics', { method: 'POST', body: payload }),

  updateTopic: (id, payload) =>
    request(`/topics/${id}`, { method: 'PATCH', body: payload }),

  deleteTopic: (id) =>
    request(`/topics/${id}`, { method: 'DELETE' }),

  // Learning Materials
  listMaterials: (topicId) =>
    request(`/materials/topic/${topicId}`),

  createMaterial: (topicId, payload) =>
    request(`/materials/topic/${topicId}`, {
      method: 'POST',
      body: payload,
    }),

  updateMaterial: (id, payload) =>
    request(`/materials/${id}`, { method: 'PATCH', body: payload }),

  deleteMaterial: (id) =>
    request(`/materials/${id}`, { method: 'DELETE' }),

  // Quizzes
  listQuizzes: (params) =>
    request('/quizzes', { params }),

  getQuiz: (id) =>
    request(`/quizzes/${id}`),

  createQuiz: (payload) =>
    request('/quizzes', { method: 'POST', body: payload }),

  deleteQuiz: (id) =>
    request(`/quizzes/${id}`, { method: 'DELETE' }),

  submitQuizAttempt: (quizId, payload) =>
    request(`/quizzes/${quizId}/attempts`, {
      method: 'POST',
      body: payload,
    }),

  listQuizAttempts: (params) =>
    request('/quiz-attempts', { params }),

  generateQuiz: (payload) =>
  request('/quiz-generator/generate', {
    method: 'POST',
    body: payload,
  }),

  // Study Planner
  listStudySessions: (params) =>
    request('/planner/sessions', { params }),

  createStudySession: (payload) =>
    request('/planner/sessions', { method: 'POST', body: payload }),

  updateStudySession: (id, payload) =>
    request(`/planner/sessions/${id}`, { method: 'PATCH', body: payload }),

  deleteStudySession: (id) =>
    request(`/planner/sessions/${id}`, { method: 'DELETE' }),

  generateStudyPlan: (payload) =>
    request('/planner/generate', { method: 'POST', body: payload }),

  // Predictions and AI
  getPredictionsOverview: () =>
    request('/predictions/overview'),

  refreshPredictions: () =>
    request('/predictions/refresh', { method: 'POST' }),

  getWeakTopics: () =>
    request('/predictions/weak-topics'),

  getRecommendations: () =>
    request('/predictions/recommendations'),

  getModelInfo: () =>
    request('/predictions/model-info'),

  // Analytics
  getAnalyticsSummary: () =>
    request('/analytics/summary'),

  getAnalyticsTrends: (params) =>
    request('/analytics/trends', { params }),

  getRetentionComparison: () =>
    request('/analytics/retention-comparison'),
};