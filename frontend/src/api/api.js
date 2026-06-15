const API_BASE_URL = 'http://localhost:8000/api';


async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const responseText = await response.text();
  let data = null;
  try {
    data = responseText ? JSON.parse(responseText) : null;
  } catch (e) {
    data = { detail: responseText };
  }

  if (!response.ok) {
    const errorMsg = data?.detail || 'An error occurred';
    throw new Error(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
  }

  return data;
}

export const authApi = {
  async register(name, email, password) {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },

  async login(email, password) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data && data.access_token) {
      localStorage.setItem('token', data.access_token);
    }
    return data;
  },

  async getMe() {
    return apiRequest('/auth/me', {
      method: 'GET',
    });
  },

  logout() {
    localStorage.removeItem('token');
  }
};

export const examApi = {
  async uploadPaper(file, subject) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('subject', subject);

    return apiRequest('/upload', {
      method: 'POST',
      body: formData,
    });
  },

  async getHistory() {
    return apiRequest('/history', {
      method: 'GET',
    });
  },

  async getUploadDetails(id) {
    return apiRequest(`/history/${id}`, {
      method: 'GET',
    });
  },

  async getCombinedDetails(ids) {
    const params = ids.map(id => `ids=${id}`).join('&');
    return apiRequest(`/history/aggregate?${params}`, {
      method: 'GET',
    });
  },

  async deleteUpload(id) {
    return apiRequest(`/history/${id}`, {
      method: 'DELETE',
    });
  },

  async chatWithAI(uploadId, message, uploadIds = null) {
    return apiRequest('/analyze/chat', {
      method: 'POST',
      body: JSON.stringify({ upload_id: uploadId, upload_ids: uploadIds, message }),
    });
  },

  async compareSyllabus(file, uploadIds) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_ids', JSON.stringify(uploadIds));

    return apiRequest('/analyze/compare-syllabus', {
      method: 'POST',
      body: formData,
    });
  }
};
