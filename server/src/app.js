import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { member4Swagger } from './docs/member4.swagger.js';
import { swaggerSpec } from './docs/swaggerSpec.js';
import chatRoutes from './routes/chatRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import communityRoutes from './routes/communityRoutes.js';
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

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/openapi.json', (_req, res) => res.json(swaggerSpec));
app.get('/api/docs/member4.json', (_req, res) => res.json(member4Swagger));

app.use('/api', communityRoutes);
app.use('/api', voteRoutes);
app.use('/api', commentRoutes);
app.use('/api', chatRoutes);

app.use('/api', (req, res, next) =>
  process.env.ALLOW_DEV_AUTH_STUB === 'true' ? devRoutes(req, res, next) : next()
);

app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, _req, res, _next) => {
  const statusCode = err.statusCode || err.status || 500;
  const message = statusCode >= 500 ? 'Internal server error' : err.message || 'Request error';
  if (statusCode >= 500) {
    console.error(err);
  }
  res.status(statusCode).json({ message });
});

export default app;
