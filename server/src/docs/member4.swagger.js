/**
 * OpenAPI 3.0 Swagger entries owned by Member 4 (Voting, Nested Comments & Private Chat).
 * Exported so Member 3 can merge `paths` and `schemas` into the consolidated Swagger spec.
 */
export const member4Swagger = {
  tags: [
    { name: 'Voting', description: 'Concurrency-safe post upvotes & downvotes' },
    { name: 'Comments', description: 'Nested post discussions & replies' },
    { name: 'Chat', description: 'Private 1-on-1 student messaging (bonus)' },
  ],
  paths: {
    '/api/posts/{id}/vote': {
      put: {
        tags: ['Voting'],
        summary: 'Cast, switch, or remove a vote on a post',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'Post ObjectId' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['value'],
                properties: {
                  value: { type: 'integer', enum: [1, -1, 0], description: '1 = upvote, -1 = downvote, 0 = remove' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Updated post score and active userVote' },
          400: { description: 'Invalid post ID or vote value' },
          401: { description: 'Authentication required' },
          404: { description: 'Post not found' },
        },
      },
      get: {
        tags: ['Voting'],
        summary: "Get the logged-in user's vote on a post",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Returns { postId, userVote }' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/posts/{id}/comments': {
      get: {
        tags: ['Comments'],
        summary: 'List nested comments for a post',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Nested comment tree and totalCount' },
          404: { description: 'Post not found' },
        },
      },
      post: {
        tags: ['Comments'],
        summary: 'Create a top-level comment or nested reply',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: {
                  content: { type: 'string', minLength: 1, maxLength: 5000 },
                  parentCommentId: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Created comment' },
          400: { description: 'Invalid input or parent comment belongs to a different post' },
          401: { description: 'Authentication required' },
          404: { description: 'Post or parent comment not found' },
        },
      },
    },
    '/api/comments/{id}': {
      patch: {
        tags: ['Comments'],
        summary: 'Edit an owned comment',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: { content: { type: 'string', minLength: 1, maxLength: 5000 } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Updated comment with isEdited=true' },
          403: { description: 'Forbidden (not comment author)' },
          404: { description: 'Comment not found' },
        },
      },
      delete: {
        tags: ['Comments'],
        summary: 'Delete an owned comment and its nested replies',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Deleted comment subtree count and IDs' },
          403: { description: 'Forbidden (not comment author)' },
          404: { description: 'Comment not found' },
        },
      },
    },
    '/api/conversations': {
      get: {
        tags: ['Chat'],
        summary: "List the authenticated user's private conversations",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Array of conversations sorted by recent activity' } },
      },
      post: {
        tags: ['Chat'],
        summary: 'Find or create a 1-on-1 conversation with another user',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['recipientId'],
                properties: { recipientId: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Conversation object' } },
      },
    },
    '/api/conversations/{id}/messages': {
      get: {
        tags: ['Chat'],
        summary: 'Get message history for a conversation',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Conversation metadata and chronological messages' },
          403: { description: 'Not a participant in this conversation' },
        },
      },
      post: {
        tags: ['Chat'],
        summary: 'Send a private message and broadcast over Socket.IO',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: { content: { type: 'string', minLength: 1, maxLength: 2000 } },
              },
            },
          },
        },
        responses: {
          201: { description: 'Saved message emitted via message:new event' },
          403: { description: 'Not a participant in this conversation' },
        },
      },
    },
  },
};
