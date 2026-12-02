import { apiRequest } from './apiClient';

export const getConversations = () => apiRequest('/conversations');

export const startConversation = (recipientId) =>
  apiRequest('/conversations', {
    method: 'POST',
    body: { recipientId },
  });

export const getMessages = (conversationId) =>
  apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages`);

export const sendMessage = (conversationId, content) =>
  apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    body: { content },
  });
