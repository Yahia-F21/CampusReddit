import { apiRequest } from './apiClient';

export const getPosts = (
  { sort = 'new', page = 1, limit = 10, communityId, joined = false } = {},
  signal
) => {
  const params = new URLSearchParams({
    sort: String(sort),
    page: String(page),
    limit: String(limit),
  });
  if (communityId) {
    params.set('communityId', String(communityId));
  }
  if (joined) {
    params.set('joined', 'true');
  }
  return apiRequest(`/posts?${params.toString()}`, { signal });
};

export const getPost = (id, signal) =>
  apiRequest(`/posts/${encodeURIComponent(id)}`, { signal });

export const createPost = ({ communityId, title, content }) =>
  apiRequest('/posts', {
    method: 'POST',
    body: { communityId, title, content },
  });

export const updatePost = (id, { title, content }) =>
  apiRequest(`/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { title, content },
  });

export const deletePost = (id) =>
  apiRequest(`/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

export const summarizePost = (id) =>
  apiRequest(`/posts/${encodeURIComponent(id)}/summarize`, {
    method: 'POST',
  });
