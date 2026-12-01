import { createRequire } from 'node:module';
import { member4Swagger } from './member4.swagger.js';

const require = createRequire(import.meta.url);
const member2Swagger = require('./member2.swagger.json');

/**
 * Consolidated OpenAPI 3.0 specification combining Member 2 (Communities & Moderation)
 * and Member 4 (Voting, Nested Comments & Private Chat).
 */
export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CampusReddit — Integrated Team API (Members 2 & 4)',
    version: '1.0.0',
    description:
      'Communities, moderation, concurrency-safe voting, nested comment threads, and real-time private chat. Click Authorize and paste a JWT from POST /api/dev/login.',
  },
  tags: [
    { name: 'Communities', description: 'Create, read, join, and leave communities (Member 2)' },
    { name: 'Moderation', description: 'Community creator post & comment moderation (Member 2)' },
    ...member4Swagger.tags,
    { name: 'Demo', description: 'Development-only user listing and token helper' },
  ],
  paths: {
    ...member2Swagger.paths,
    ...member4Swagger.paths,
  },
  components: member2Swagger.components,
};
