import 'dotenv/config';
import http from 'node:http';
import app from './app.js';
import { connectDB } from './config/db.js';
import { Comment } from './models/Comment.js';
import { Community } from './models/Community.js';
import { Conversation } from './models/Conversation.js';
import { Membership } from './models/Membership.js';
import { Message } from './models/Message.js';
import { Post } from './models/Post.js';
import { User } from './models/User.js';
import { Vote } from './models/Vote.js';
import { attachSocketServer } from './socket.js';

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  await connectDB(process.env.MONGODB_URI);

  // Guarantee unique & compound indexes are ready before traffic hits transactions.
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
    console.log(`Server listening on http://localhost:${PORT}`);
    console.log(`Swagger UI ready at http://localhost:${PORT}/api-docs`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
