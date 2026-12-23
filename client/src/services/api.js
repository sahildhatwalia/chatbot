const TOKEN_KEY = 'supportly_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return data;
}

export const api = {
  health: () => request('/health'),

  // Auth
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  loginDemo: () => request('/auth/demo', { method: 'POST' }),
  me: () => request('/auth/me'),

  // Sessions
  getSessions: (q = '') =>
    request(`/sessions${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createSession: (title) =>
    request('/sessions', { method: 'POST', body: JSON.stringify({ title }) }),
  renameSession: (id, title) =>
    request(`/sessions/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  deleteSession: (id) => request(`/sessions/${id}`, { method: 'DELETE' }),
  getSessionMessages: (id) => request(`/sessions/${id}/messages`),

  // Feedback
  setFeedback: (messageId, feedback) =>
    request(`/chat/messages/${messageId}/feedback`, {
      method: 'PATCH',
      body: JSON.stringify({ feedback }),
    }),

  // Documents / Knowledge Base
  getDocuments: () => request('/documents'),
  uploadDocument: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/documents/upload', { method: 'POST', body: formData });
  },
  searchDocuments: (query, topK = 4) =>
    request('/documents/search', {
      method: 'POST',
      body: JSON.stringify({ query, topK }),
    }),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),
};

export async function streamChatMessage({
  sessionId,
  content,
  signal,
  onMeta,
  onSources,
  onToken,
  onDone,
  onError,
}) {
  const token = getToken();
  const response = await fetch(`/api/chat/${sessionId}/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ content }),
    signal,
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => null);
    throw new Error(errData?.error || `Stream failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const dispatchEvent = (rawBlock) => {
    const lines = rawBlock.split('\n');
    let eventName = 'message';
    const dataLines = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    let payload;
    try {
      payload = JSON.parse(dataLines.join('\n'));
    } catch {
      return;
    }

    if (eventName === 'meta' && onMeta) onMeta(payload);
    if (eventName === 'sources' && onSources) onSources(payload);
    if (eventName === 'token' && onToken) onToken(payload.text || '');
    if (eventName === 'done' && onDone) onDone(payload);
    if (eventName === 'error' && onError) onError(payload.message || 'Streaming error');
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      if (part.trim()) dispatchEvent(part);
    }
  }

  if (buffer.trim()) {
    dispatchEvent(buffer);
  }
}

