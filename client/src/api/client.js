const API_BASE = import.meta.env.VITE_API_URL || '';

/**
 * Unified HTTP request helper attaching Member 1/2 JWT or dev-stub user header.
 */
async function apiRequest(path, { method = 'GET', body, token, devUserId, signal } = {}) {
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
    signal,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  // Dev / Demo bootstrap & JWT login (Member 1 replacement target)
  fetchDevBootstrap: () => apiRequest('/api/dev/bootstrap'),
  loginDevUser: (userId) =>
    apiRequest('/api/dev/login', { method: 'POST', body: { userId } }),

  // Communities & Moderation (Member 2)
  getCommunities: (auth, signal) => apiRequest('/api/communities', { ...auth, signal }),
  createCommunity: (body, auth) =>
    apiRequest('/api/communities', { method: 'POST', body, ...auth }),
  joinCommunity: (id, auth) =>
    apiRequest(`/api/communities/${id}/membership`, { method: 'PUT', ...auth }),
  leaveCommunity: (id, auth) =>
    apiRequest(`/api/communities/${id}/membership`, { method: 'DELETE', ...auth }),
  getCommunityPosts: (id, sort, page, auth, signal) =>
    apiRequest(`/api/communities/${id}/posts?sort=${sort}&page=${page}&limit=5`, {
      ...auth,
      signal,
    }),
  moderateItem: (communityId, type, itemId, auth) =>
    apiRequest(`/api/communities/${communityId}/moderation/${type}/${itemId}`, {
      method: 'DELETE',
      ...auth,
    }),

  // Voting (Member 4)
  getMyVote: (postId, auth) => apiRequest(`/api/posts/${postId}/vote`, auth),
  castVote: (postId, value, auth) =>
    apiRequest(`/api/posts/${postId}/vote`, { method: 'PUT', body: { value }, ...auth }),

  // Nested Comments (Member 4)
  getComments: (postId, signal) => apiRequest(`/api/posts/${postId}/comments`, { signal }),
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

  // Private Chat (Member 4 bonus)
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
