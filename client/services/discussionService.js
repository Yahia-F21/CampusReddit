import { apiRequest } from './apiClient';

export const getMyVote = (postId) =>
  apiRequest(`/posts/${encodeURIComponent(postId)}/vote`);

export const castVote = (postId, value) =>
  apiRequest(`/posts/${encodeURIComponent(postId)}/vote`, {
    method: 'PUT',
    body: { value },
  });

export const getComments = (postId, signal) =>
  apiRequest(`/posts/${encodeURIComponent(postId)}/comments`, { signal });

export const createComment = (postId, { content, parentCommentId = null }) =>
  apiRequest(`/posts/${encodeURIComponent(postId)}/comments`, {
    method: 'POST',
    body: { content, parentCommentId },
  });

export const updateComment = (commentId, content) =>
  apiRequest(`/comments/${encodeURIComponent(commentId)}`, {
    method: 'PATCH',
    body: { content },
  });

export const deleteComment = (commentId) =>
  apiRequest(`/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
  });
