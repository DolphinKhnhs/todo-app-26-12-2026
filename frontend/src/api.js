const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Không thể kết nối đến máy chủ');
  }

  return data;
}

export function fetchTasks(filter = 'all', search = '') {
  const params = new URLSearchParams();
  if (filter) params.set('filter', filter);
  if (search.trim()) params.set('search', search.trim());
  return request(`/api/tasks?${params.toString()}`);
}

export function fetchStats() {
  return request('/api/tasks/stats');
}

export function createTask(payload) {
  return request('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateTask(id, payload) {
  return request(`/api/tasks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export function toggleTaskComplete(id) {
  return request(`/api/tasks/${id}/toggle`, {
    method: 'PATCH'
  });
}

export function updateTaskStatus(id, status) {
  return request(`/api/tasks/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}

export function deleteTask(id) {
  return request(`/api/tasks/${id}`, {
    method: 'DELETE'
  });
}
