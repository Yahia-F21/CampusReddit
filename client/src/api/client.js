const API_BASE = import.meta.env.VITE_API_URL || '';

/**
 * Unified HTTP request helper attaching Member 1 JWT or dev-stub user header.
 */
async function apiRequest(path, { method = 'GET', body, token, devUserId } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (devUserId) {
    headers['x-dev-user-id'] = devUserId;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  fetchDevBootstrap: () => apiRequest('/api/dev/bootstrap'),

  // Voting
  getMyVote: (postId, auth) => apiRequest(`/api/posts/${postId}/vote`, auth),
  castVote: (postId, value, auth) =>
    apiRequest(`/api/posts/${postId}/vote`, { method: 'PUT', body: { value }, ...auth }),

  // Nested Comments
  getComments: (postId) => apiRequest(`/api/posts/${postId}/comments`),
  createComment: (postId, { content, parentCommentId }, auth) =>
    apiRequest(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: { content, parentCommentId },
      ...auth,
    }),
  updateComment: (commentId, content, auth) =>
    apiRequest(`/api/comments/${commentId}`, { method: 'PATCH', body: { content }, ...auth }),
  deleteComment: (commentId, auth) =>
    apiRequest(`/api/comments/${commentId}`, { method: 'DELETE', ...auth }),

  // Private Chat (bonus)
  getConversations: (auth) => apiRequest('/api/conversations', auth),
  startConversation: (recipientId, auth) =>
    apiRequest('/api/conversations', { method: 'POST', body: { recipientId }, ...auth }),
  getMessages: (conversationId, auth) =>
    apiRequest(`/api/conversations/${conversationId}/messages`, auth),
  sendMessage: (conversationId, content, auth) =>
    apiRequest(`/api/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: { content },
      ...auth,
    }),
};
