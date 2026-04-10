import axios from 'axios';

const API_BASE = '';

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  login: (data) => api.post('/api/auth/login', data),
  getUsers: () => api.get('/api/auth/users'),
  createUser: (data) => api.post('/api/auth/users', data),
};

export const customerApi = {
  getAll: (params) => api.get('/api/customers', { params }),
  getById: (id) => api.get(`/api/customers/${id}`),
  create: (data) => api.post('/api/customers', data),
  update: (id, data) => api.put(`/api/customers/${id}`, data),
  delete: (id) => api.delete(`/api/customers/${id}`),
};

export const conversationApi = {
  getAll: (params) => api.get('/api/conversations', { params }),
  getById: (id) => api.get(`/api/conversations/${id}`),
  getMessages: (id) => api.get(`/api/conversations/${id}/messages`),
  sendMessage: (id, data) => api.post(`/api/conversations/${id}/messages`, data),
  assign: (id, data) => api.put(`/api/conversations/${id}/assign`, data),
  updateStatus: (id, status) => api.put(`/api/conversations/${id}/status?status=${status}`),
  create: (data) => api.post('/api/conversations', data),
  incoming: (data) => api.post('/mock/webchat/message', data),
};

export const ticketApi = {
  getAll: (params) => api.get('/api/tickets', { params }),
  getById: (id) => api.get(`/api/tickets/${id}`),
  create: (data) => api.post('/api/tickets', data),
  update: (id, data) => api.put(`/api/tickets/${id}`, data),
  getComments: (id) => api.get(`/api/tickets/${id}/comments`),
  addComment: (id, data) => api.post(`/api/tickets/${id}/comments`, data),
  getStats: () => api.get('/api/tickets/stats'),
};

export const chatbotApi = {
  ask: (data) => api.post('/api/chatbot/ask', data),
  getFaqs: () => api.get('/api/chatbot/faqs'),
  createFaq: (data) => api.post('/api/chatbot/faqs', data),
  deleteFaq: (id) => api.delete(`/api/chatbot/faqs/${id}`),
};

export const reportApi = {
  getDashboard: () => api.get('/api/reports/dashboard'),
  getDaily: () => api.get('/api/reports/daily'),
  getChannels: () => api.get('/api/reports/channels'),
};

export const mockApi = {
  facebookWebhook: (data) => api.post('/mock/facebook/webhook', data),
  zaloWebhook: (data) => api.post('/mock/zalo/webhook', data),
  webchatMessage: (data) => api.post('/mock/webchat/message', data),
};

export default api;