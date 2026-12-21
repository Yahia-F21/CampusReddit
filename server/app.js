const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const { corsOriginValidator } = require('./config/cors');
const { swaggerSpec } = require('./docs/swaggerSpec');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const searchRoutes = require('./routes/searchRoutes');
const communityRoutes = require('./routes/communityRoutes');
const postRoutes = require('./routes/postRoutes');
const voteRoutes = require('./routes/voteRoutes');
const commentRoutes = require('./routes/commentRoutes');
const chatRoutes = require('./routes/chatRoutes');
const errorHandler = require('./middleware/errorMiddleware');

const app = express();

app.use(
  cors({
    origin: corsOriginValidator,
    credentials: true,
  })
);
app.use(express.json({ limit: '50kb' }));

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'campusreddit-server' });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/openapi.json', (_req, res) => res.json(swaggerSpec));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/search', searchRoutes);

app.use('/api', communityRoutes);
app.use('/api', postRoutes);
app.use('/api', voteRoutes);
app.use('/api', commentRoutes);
app.use('/api', chatRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use(errorHandler);

module.exports = app;
