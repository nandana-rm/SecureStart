const API_BASE = '/api/v1';

export const getAuthToken = () => localStorage.getItem('securestart_token');
export const setAuthToken = (token) => localStorage.setItem('securestart_token', token);
export const removeAuthToken = () => {
  localStorage.removeItem('securestart_token');
  localStorage.removeItem('securestart_user');
};

/**
 * Distinguishes real backend/Supabase JWTs from client-side demo tokens (`token-user-...`).
 */
export const isRealBackendToken = () => {
  const token = getAuthToken();
  return Boolean(token && !token.startsWith('token-'));
};

export const getCurrentUser = () => {
  const user = localStorage.getItem('securestart_user');
  return user ? JSON.parse(user) : null;
};

export const setCurrentUser = (user) => {
  localStorage.setItem('securestart_user', JSON.stringify(user));
};

export async function apiRequest(endpoint, options = {}) {
  const { skipAuthRedirect = false, ...fetchOptions } = options;
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...fetchOptions.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

<<<<<<< HEAD
  if (response.status === 401 && !skipAuthRedirect) {
    removeAuthToken();
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
=======
  if (response.status === 401) {
    const isLocalDemoToken = token && token.startsWith('token-');
    if (!isLocalDemoToken && !options.skipAuthRedirect) {
      removeAuthToken();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
>>>>>>> b5c4ca3 (Module 1 (F-1.4): Website Reconnaissance & Attack Surface Mapping Engine, UI Explorer, and Bloom Cafe / Urban Bites test targets)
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

export const reconApi = {
  run: (websiteId, options = { max_depth: 2, max_pages: 25, use_playwright: true }) =>
    apiRequest(`/recon/${websiteId}/run`, {
      method: 'POST',
      body: JSON.stringify(options),
    }),
  getMap: (websiteId) => apiRequest(`/recon/${websiteId}/map`),
};

export const scanApi = {
  trigger: (website_id) => apiRequest('/scans/', { method: 'POST', body: JSON.stringify({ website_id }) }),
  get: (scan_id, options = {}) => apiRequest(`/scans/${scan_id}`, options),
  list: (options = {}) => apiRequest('/scans/', options),
};

export const module3Api = {
  status: () => apiRequest('/module3/status', { skipAuthRedirect: true }),
  remediateScan: (scanId, force = false) =>
    apiRequest(`/module3/scans/${scanId}/remediate?force=${force}`, {
      method: 'POST',
      skipAuthRedirect: true,
    }),
  getWebsiteHistory: (websiteId) =>
    apiRequest(`/module3/websites/${websiteId}/history`, { skipAuthRedirect: true }),
  listRemediations: (websiteId, filters = {}) => {
    const params = new URLSearchParams();
    if (filters.manual_status) params.set('manual_status', filters.manual_status);
    if (filters.verified_status) params.set('verified_status', filters.verified_status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiRequest(`/module3/websites/${websiteId}/remediations${qs}`, {
      skipAuthRedirect: true,
    });
  },
  updateRemediation: (remId, payload) =>
    apiRequest(`/module3/remediations/${remId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      skipAuthRedirect: true,
    }),
  reconcileWebsiteScan: (websiteId, scanId) =>
    apiRequest(`/module3/websites/${websiteId}/reconcile/${scanId}`, {
      method: 'POST',
      skipAuthRedirect: true,
    }),
};

export const reportsApi = {
  list: () => apiRequest('/reports/', { skipAuthRedirect: true }),
  downloadScanPdf: async (scanId, fallbackFilename = `SecureStart_Report_${scanId}.pdf`) => {
    const token = getAuthToken();
    const response = await fetch(`${API_BASE}/reports/scans/${scanId}/download`, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!response.ok) {
      let detail = response.statusText || 'Failed to download PDF report';
      try {
        const errJson = await response.json();
        detail = errJson?.detail || detail;
      } catch {
        // Non-JSON error response
      }
      throw new Error(detail);
    }

    const contentDisposition = response.headers.get('content-disposition') || '';
    const match = contentDisposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : fallbackFilename;

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return filename;
  },
};
