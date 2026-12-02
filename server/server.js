require('dotenv').config();
const http = require('node:http');
const app = require('./app');
const connectDB = require('./config/db');
const { attachSocketServer } = require('./socket');
const User = require('./models/User');
const Community = require('./models/Community');
const Membership = require('./models/Membership');
const Post = require('./models/Post');
const Vote = require('./models/Vote');
const Comment = require('./models/Comment');
const Conversation = require('./models/Conversation');
const Message = require('./models/Message');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  await Promise.all([
    User.init(),
    Community.init(),
    Membership.init(),
    Post.init(),
    Vote.init(),
    Comment.init(),
    Conversation.init(),
    Message.init(),
  ]);

  const server = http.createServer(app);
  const io = attachSocketServer(server);
  app.set('io', io);

  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Swagger UI ready at http://localhost:${PORT}/api-docs`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
