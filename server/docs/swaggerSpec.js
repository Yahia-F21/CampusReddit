/**
 * Consolidated OpenAPI 3.0.3 specification combining:
 * - Member 1 (Accounts, Profiles & Search)
 * - Member 2 (Communities & Moderation)
 * - Member 3 (Posts, Global Feed & AI Summarization)
 * - Member 4 (Voting, Nested Comments & Private Chat)
 */
const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CampusReddit — Integrated Platform API',
    version: '1.0.0',
    description:
      'Accounts, profiles, search, communities, moderation, posts, global feed, AI post summarization, concurrency-safe voting, nested comment threads, and real-time private chat. Register or log in via /api/auth/login and paste the returned JWT in Authorize.',
  },
  tags: [
    { name: 'Auth', description: 'Account registration and JWT login (Member 1)' },
    { name: 'Users', description: 'User directory and profile viewing/editing (Member 1)' },
    { name: 'Search', description: 'Search users and communities (Member 1)' },
    { name: 'Communities', description: 'Create, read, join, leave, and post in communities (Member 2)' },
    { name: 'Moderation', description: 'Community creator post & comment moderation (Member 2)' },
    { name: 'Posts', description: 'Global feed, post detail, creation, editing & deletion (Member 3)' },
    { name: 'AI', description: 'Server-side generative AI post summarization (Member 3)' },
    { name: 'Voting', description: 'Concurrency-safe post upvotes & downvotes (Member 4)' },
    { name: 'Comments', description: 'Nested post discussions & replies (Member 4)' },
    { name: 'Chat', description: 'Private 1-on-1 student messaging (Member 4)' },
  ],
  paths: {
    '/api/health': {
      get: {
        summary: 'Check API status',
        tags: ['Auth'],
        responses: { 200: { description: 'Service is healthy' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'email', 'password'],
                properties: {
                  username: { type: 'string', minLength: 3, maxLength: 30 },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 6 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'User registered successfully' },
          400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          409: { description: 'Username or email already taken', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user and issue JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['password'],
                properties: {
                  username: { type: 'string', description: 'Username or email' },
                  email: { type: 'string', description: 'Optional email if username omitted' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Authenticated JWT and user object',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    token: { type: 'string' },
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    },
    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'List registered users (public fields)',
        security: [{}, { bearerAuth: [] }],
        parameters: [
          { name: 'q', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Array of public user profiles' } },
      },
    },
    '/api/users/me': {
      get: {
        tags: ['Users'],
        summary: "Get the authenticated user's profile",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Authenticated user profile' },
          401: { description: 'Authentication required' },
        },
      },
      patch: {
        tags: ['Users'],
        summary: "Update the authenticated user's email, avatar, or bio",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email' },
                  avatar: { type: 'string', maxLength: 500 },
                  bio: { type: 'string', maxLength: 300 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Profile updated successfully' },
          400: { description: 'Validation error' },
          401: { description: 'Authentication required' },
          403: { description: 'Restricted field update attempted' },
          409: { description: 'Email already in use' },
        },
      },
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Get public user profile by ID',
        security: [{}, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Public user profile' },
          404: { description: 'User not found' },
        },
      },
    },
    '/api/search': {
      get: {
        tags: ['Search'],
        summary: 'Search users and communities',
        parameters: [
          { name: 'q', in: 'query', required: false, schema: { type: 'string', maxLength: 100 } },
          { name: 'type', in: 'query', required: false, schema: { type: 'string', enum: ['all', 'users', 'communities'], default: 'all' } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 10 } },
        ],
        responses: {
          200: { description: 'Paginated matching users and communities' },
          400: { description: 'Invalid search query or type' },
        },
      },
    },
    '/api/communities': {
      get: {
        summary: 'List communities and current membership',
        tags: ['Communities'],
        security: [{}, { bearerAuth: [] }],
        parameters: [
          { name: 'joined', in: 'query', required: false, schema: { type: 'boolean', default: false } },
        ],
        responses: {
          200: {
            description: 'Success',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Community' } },
              },
            },
          },
        },
      },
      post: {
        summary: 'Create community and join as creator',
        tags: ['Communities'],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateCommunity' },
            },
          },
        },
        responses: {
          201: { description: 'Created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Community' } } } },
          400: { description: 'Invalid request', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          401: { description: 'Authentication required' },
          409: { description: 'Already exists', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    },
    '/api/communities/{id}': {
      get: {
        summary: 'View community information',
        tags: ['Communities'],
        security: [{}, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Success', content: { 'application/json': { schema: { $ref: '#/components/schemas/Community' } } } },
          400: { description: 'Invalid request' },
          404: { description: 'Not found' },
        },
      },
    },
    '/api/communities/{id}/membership': {
      put: {
        summary: 'Join community (idempotent)',
        tags: ['Communities'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Success', content: { 'application/json': { schema: { $ref: '#/components/schemas/Community' } } } },
          401: { description: 'Authentication required' },
          404: { description: 'Not found' },
        },
      },
      delete: {
        summary: 'Leave community (idempotent)',
        tags: ['Communities'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Success', content: { 'application/json': { schema: { $ref: '#/components/schemas/Community' } } } },
          401: { description: 'Authentication required' },
          404: { description: 'Not found' },
        },
      },
    },
    '/api/communities/{id}/posts': {
      get: {
        summary: 'Read active posts in this community',
        tags: ['Communities'],
        security: [{}, { bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'sort', in: 'query', required: false, schema: { type: 'string', enum: ['new', 'top'], default: 'new' } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 100000, default: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 } },
        ],
        responses: {
          200: { description: 'Success', content: { 'application/json': { schema: { $ref: '#/components/schemas/PostPage' } } } },
          400: { description: 'Invalid request' },
          404: { description: 'Not found' },
        },
      },
      post: {
        summary: 'Create a new post in this community',
        tags: ['Communities'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title'],
                properties: {
                  title: { type: 'string', minLength: 1, maxLength: 200 },
                  content: { type: 'string', maxLength: 10000 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Created post' },
          400: { description: 'Invalid request' },
          401: { description: 'Authentication required' },
          404: { description: 'Community not found' },
        },
      },
    },
    '/api/communities/{id}/moderation/{type}/{itemId}': {
      delete: {
        summary: 'Remove a post or comment as creator only',
        tags: ['Moderation'],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'type', in: 'path', required: true, schema: { type: 'string', enum: ['post', 'comment'] } },
          { name: 'itemId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Success' },
          400: { description: 'Invalid request' },
          401: { description: 'Authentication required' },
          403: { description: 'Not community creator' },
          404: { description: 'Not found' },
        },
      },
    },
    '/api/posts': {
      get: {
        tags: ['Posts'],
        summary: 'List global or filtered feed posts with sorting and pagination',
        security: [{}, { bearerAuth: [] }],
        parameters: [
          { name: 'sort', in: 'query', required: false, schema: { type: 'string', enum: ['new', 'top'], default: 'new' } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 100000, default: 1 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 } },
          { name: 'communityId', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'joined', in: 'query', required: false, schema: { type: 'boolean', default: false } },
        ],
        responses: {
          200: { description: 'Paginated feed posts', content: { 'application/json': { schema: { $ref: '#/components/schemas/PostPage' } } } },
          400: { description: 'Invalid sort, page, limit, or communityId', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          404: { description: 'Community not found when communityId is specified' },
        },
      },
      post: {
        tags: ['Posts'],
        summary: 'Create a new post in a community',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['communityId', 'title'],
                properties: {
                  communityId: { type: 'string' },
                  title: { type: 'string', minLength: 1, maxLength: 200 },
                  content: { type: 'string', maxLength: 10000 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Created post', content: { 'application/json': { schema: { type: 'object', properties: { post: { $ref: '#/components/schemas/Post' } } } } } },
          400: { description: 'Validation error' },
          401: { description: 'Authentication required' },
          404: { description: 'Community not found' },
        },
      },
    },
    '/api/posts/{id}': {
      get: {
        tags: ['Posts'],
        summary: 'Get a single post by ID',
        security: [{}, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Post detail', content: { 'application/json': { schema: { type: 'object', properties: { post: { $ref: '#/components/schemas/Post' } } } } } },
          400: { description: 'Invalid post ID' },
          404: { description: 'Post not found or removed by moderator' },
        },
      },
      patch: {
        tags: ['Posts'],
        summary: 'Edit an owned post',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string', minLength: 1, maxLength: 200 },
                  content: { type: 'string', maxLength: 10000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Updated post with isEdited=true', content: { 'application/json': { schema: { type: 'object', properties: { post: { $ref: '#/components/schemas/Post' } } } } } },
          400: { description: 'Invalid payload or ID' },
          401: { description: 'Authentication required' },
          403: { description: 'Forbidden (not post author)' },
          404: { description: 'Post not found' },
        },
      },
      delete: {
        tags: ['Posts'],
        summary: 'Delete an owned post and clean up its votes and comments',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Post deleted' },
          400: { description: 'Invalid post ID' },
          401: { description: 'Authentication required' },
          403: { description: 'Forbidden (not post author)' },
          404: { description: 'Post not found' },
        },
      },
    },
    '/api/posts/{id}/summarize': {
      post: {
        tags: ['AI', 'Posts'],
        summary: 'Generate a concise AI summary for a post',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Generated summary', content: { 'application/json': { schema: { $ref: '#/components/schemas/AISummary' } } } },
          400: { description: 'Invalid post ID' },
          401: { description: 'Authentication required' },
          404: { description: 'Post not found or removed' },
          502: { description: 'AI provider request failed or timed out' },
          503: { description: 'AI API key not configured on server' },
        },
      },
    },
    '/api/posts/{id}/vote': {
      put: {
        tags: ['Voting'],
        summary: 'Cast, switch, or remove a vote on a post',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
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
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          username: { type: 'string' },
          email: { type: 'string' },
          bio: { type: 'string' },
          avatar: { type: 'string' },
          role: { type: 'string', enum: ['user', 'moderator', 'admin'] },
        },
      },
      Community: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          name: { type: 'string' },
          slug: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          creatorId: { type: 'string' },
          memberCount: { type: 'integer' },
          membersCount: { type: 'integer' },
          isMember: { type: 'boolean' },
          isModerator: { type: 'boolean' },
        },
      },
      CreateCommunity: {
        type: 'object',
        required: ['name', 'description'],
        properties: {
          name: { type: 'string', example: 'StudyGroups', pattern: '^[A-Za-z0-9_]{3,21}$' },
          title: { type: 'string', maxLength: 100 },
          description: { type: 'string', example: 'Students sharing study resources', maxLength: 500 },
        },
      },
      Error: {
        type: 'object',
        properties: {
          message: { type: 'string' },
        },
      },
      Post: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          communityId: { type: 'object' },
          authorId: { type: 'object' },
          title: { type: 'string' },
          content: { type: 'string' },
          score: { type: 'integer' },
          commentCount: { type: 'integer' },
          isEdited: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AISummary: {
        type: 'object',
        properties: {
          postId: { type: 'string' },
          summary: { type: 'string' },
          provider: { type: 'string', enum: ['gemini', 'openai'] },
          model: { type: 'string' },
        },
      },
      PostPage: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/Post' },
          },
          total: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
          totalPages: { type: 'integer' },
        },
      },
    },
  },
};

module.exports = { swaggerSpec };
