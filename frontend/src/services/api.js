const API_BASE = '/api/v1';

export const getAuthToken = () => localStorage.getItem('securestart_token');
export const setAuthToken = (token) => localStorage.setItem('securestart_token', token);
export const removeAuthToken = () => {
  localStorage.removeItem('securestart_token');
  localStorage.removeItem('securestart_user');
};

export const getCurrentUser = () => {
  const user = localStorage.getItem('securestart_user');
  return user ? JSON.parse(user) : null;
};

export const setCurrentUser = (user) => {
  localStorage.setItem('securestart_user', JSON.stringify(user));
};

export async function apiRequest(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    removeAuthToken();
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }

  const contentType = response.headers.get('content-type');
  let data = null;
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const errorMsg = data?.detail || data?.message || response.statusText || 'Request failed';
    throw new Error(errorMsg);
  }

  return data;
}

export const authApi = {
  login: async (email, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.access_token);
    setCurrentUser(data.user);
    return data;
  },
  register: async (name, email, password) => {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },
  me: () => apiRequest('/auth/me'),
  logout: () => {
    removeAuthToken();
    window.location.href = '/login';
  },
};

export const websiteApi = {
  list: () => apiRequest('/websites/'),
  get: (id) => apiRequest(`/websites/${id}`),
  create: (url) => apiRequest('/websites/', { method: 'POST', body: JSON.stringify({ url }) }),
  update: (id, url) => apiRequest(`/websites/${id}`, { method: 'PUT', body: JSON.stringify({ url }) }),
  delete: (id) => apiRequest(`/websites/${id}`, { method: 'DELETE' }),
  verify: (id, method = 'allowlist') =>
    apiRequest(`/websites/${id}/verify`, { method: 'POST', body: JSON.stringify({ method }) }),
};

export const module1Api = {
  syncSupabaseSession: () => apiRequest('/module1/auth/session', { method: 'POST' }),
};

export const scanApi = {
  trigger: (website_id) => apiRequest('/scans/', { method: 'POST', body: JSON.stringify({ website_id }) }),
  triggerUrl: (target_url) => apiRequest('/scans/', { method: 'POST', body: JSON.stringify({ target_url }) }),
  get: (scan_id) => apiRequest(`/scans/${scan_id}`),
  list: () => apiRequest('/scans/'),
};

export const module2Api = {
  status: () => apiRequest('/module2/status'),
  zapHealth: () => apiRequest('/module2/zap-health'),
};
