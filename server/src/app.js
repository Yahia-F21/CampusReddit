import cors from 'cors';
import express from 'express';
import { member4Swagger } from './docs/member4.swagger.js';
import chatRoutes from './routes/chatRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import devRoutes from './routes/devRoutes.js';
import voteRoutes from './routes/voteRoutes.js';

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'campusreddit-server' });
});

app.get('/api/docs/member4.json', (_req, res) => {
  res.json(member4Swagger);
});

app.use('/api', voteRoutes);
app.use('/api', commentRoutes);
app.use('/api', chatRoutes);

if (process.env.ALLOW_DEV_AUTH_STUB === 'true') {
  app.use('/api', devRoutes);
}

app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';
  res.status(statusCode).json({ message });
});

export default app;
