import axios from 'axios';

const API_BASE = 'http://localhost:8000';

const api = axios.create({ baseURL: API_BASE });

// ===== CODING =====
export const codingApi = {
  getProblems: (params = {}) => api.get('/api/coding/problems', { params }),
  getProblem: (id) => api.get(`/api/coding/problems/${id}`),
  runCode: (data) => api.post('/api/coding/run', data),
  submitCode: (data) => api.post('/api/coding/submit', data),
  aiEvaluate: (data) => api.post('/api/coding/ai-evaluate', data),
};

// ===== AI =====
export const aiApi = {
  getStatus: () => api.get('/api/ai/status'),
  generateQuestions: (data) => api.post('/api/ai/generate-questions', data),
  evaluateBehavioral: (data) => api.post('/api/ai/evaluate-behavioral', data),
  generateReport: (data) => api.post('/api/ai/generate-report', data),
};

// ===== BEHAVIORAL =====
export const behavioralApi = {
  getQuestions: (category) =>
    api.get('/api/behavioral/questions', { params: category ? { category } : {} }),
  getQuestion: (id) => api.get(`/api/behavioral/questions/${id}`),
  evaluate: (data) => api.post('/api/behavioral/evaluate', data),
};

// ===== PROGRESS =====
export const progressApi = {
  saveSession: (data) => api.post('/api/progress/sessions', data),
  getSessions: () => api.get('/api/progress/sessions'),
  getSession: (id) => api.get(`/api/progress/sessions/${id}`),
  deleteSession: (id) => api.delete(`/api/progress/sessions/${id}`),
  getStats: () => api.get('/api/progress/stats'),
};

// ===== INTERVIEW =====
export const interviewApi = {
  generateQuestion: (data) => api.post('/api/interview/generate-question', data),
  evaluateAnswer: (data) => api.post('/api/interview/evaluate-answer', data),
};

export default api;
