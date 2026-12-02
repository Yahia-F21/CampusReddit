import { apiRequest } from './apiClient';

export const getCommunities = (joined = false, signal) =>
  apiRequest(`/communities${joined ? '?joined=true' : ''}`, { signal });

export const getCommunity = (id, signal) =>
  apiRequest(`/communities/${encodeURIComponent(id)}`, { signal });

export const createCommunity = ({ name, title, description }) =>
  apiRequest('/communities', {
    method: 'POST',
    body: { name, title, description },
  });

export const joinCommunity = (id) =>
  apiRequest(`/communities/${encodeURIComponent(id)}/membership`, {
    method: 'PUT',
  });

export const leaveCommunity = (id) =>
  apiRequest(`/communities/${encodeURIComponent(id)}/membership`, {
    method: 'DELETE',
  });

export const getCommunityPosts = (id, { sort = 'new', page = 1, limit = 10 } = {}, signal) =>
  apiRequest(
    `/communities/${encodeURIComponent(id)}/posts?sort=${encodeURIComponent(sort)}&page=${page}&limit=${limit}`,
    { signal }
  );

export const createPost = (communityId, { title, content }) =>
  apiRequest(`/communities/${encodeURIComponent(communityId)}/posts`, {
    method: 'POST',
    body: { title, content },
  });

export const moderateItem = (communityId, type, itemId) =>
  apiRequest(
    `/communities/${encodeURIComponent(communityId)}/moderation/${encodeURIComponent(type)}/${encodeURIComponent(itemId)}`,
    { method: 'DELETE' }
  );
