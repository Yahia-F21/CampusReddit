import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { readFileSync } from 'node:fs';
import { memoryRepository } from './repositories/memory.js';
import { mongoRepository, initMongo } from './repositories/mongo.js';
import { demoUsers } from './repositories/fixtures.js';
import { createCommunityService, HttpError } from './services/communityService.js';
import { communityRouter, wrap } from './routes/communities.js';
const demo = process.env.DEMO_MODE === 'true' || (process.env.DEMO_MODE === undefined && process.env.NODE_ENV !== 'production');
const mode = process.env.DATA_MODE || 'memory';
const secret = process.env.JWT_SECRET || (demo ? 'local-demo-only-change-this-secret' : '');
if (!secret || !['memory', 'mongo'].includes(mode))
    throw new Error('Set JWT_SECRET and valid DATA_MODE');
if (process.env.NODE_ENV === 'production' && (demo || mode === 'memory' || secret === 'local-demo-only-change-this-secret'))
    throw new Error('Production requires MongoDB, demo disabled and a private JWT secret');
if (!demo && mode === 'memory')
    throw new Error('Memory storage is for demo only');
if (mode === 'mongo') {
    if (!process.env.MONGODB_URI)
        throw new Error('Set MONGODB_URI');
    await mongoose.connect(process.env.MONGODB_URI);
    await initMongo(demo);
}
const service = createCommunityService(mode === 'mongo' ? mongoRepository : memoryRepository(demo));
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '32kb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, mode, demo }));
if (demo) {
    app.get('/api/demo/users', (_req, res) => res.json(demoUsers));
    app.post('/api/demo/login', (req, res, next) => { const user = demoUsers.find(u => u.id === req.body?.userId); if (!user)
        return next(new HttpError(400, 'Choose a demo user')); res.json({ user, token: jwt.sign({ sub: user.id }, secret, { algorithm: 'HS256', expiresIn: '2h' }) }); });
    app.get('/api/posts/:id/comments', wrap(async (req, res) => res.json(await service.comments(req.params.id))));
}
app.use('/api/communities', communityRouter(service, secret));
const spec = JSON.parse(readFileSync(new URL('../../docs/openapi.json', import.meta.url), 'utf8'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec));
app.get('/openapi.json', (_req, res) => res.json(spec));
app.use((_req, _res, next) => next(new HttpError(404, 'Route not found')));
app.use((err, _req, res, _next) => { const status = err.status || 500; if (status >= 500)
    console.error(err); res.status(status).json({ message: status >= 500 ? 'Internal server error' : err.message }); });
const port = Number(process.env.PORT || 5000);
app.listen(port, () => console.log(`Member 2 API: http://localhost:${port} (${mode}; demo=${demo})`));
