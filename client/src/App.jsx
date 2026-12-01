import { useEffect, useState } from 'react';
import { api } from './api/client.js';
import ChatPanel from './components/ChatPanel.jsx';
import CommentSection from './components/CommentSection.jsx';
import VoteControls from './components/VoteControls.jsx';

export default function App() {
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [view, setView] = useState('post'); // 'post' | 'chat'
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .fetchDevBootstrap()
      .then(({ users: seededUsers, posts: seededPosts }) => {
        setUsers(seededUsers);
        setPosts(seededPosts);
        if (seededUsers.length) setCurrentUser(seededUsers[0]);
        if (seededPosts.length) setSelectedPostId(seededPosts[0]._id);
      })
      .catch((err) => setError(err.message));
  }, []);

  const auth = currentUser ? { devUserId: currentUser._id } : {};
  const activePost = posts.find((p) => p._id === selectedPostId);

  function updateLocalPostScore(postId, newScore) {
    setPosts((prev) => prev.map((p) => (p._id === postId ? { ...p, score: newScore } : p)));
  }

  return (
    <>
      <header className="navbar">
        <div className="nav-brand" onClick={() => setView('post')}>
          <div className="snoo-dot">r/</div>
          <span>CampusReddit</span>
        </div>

        <div className="nav-right">
          <button
            type="button"
            className={`nav-pill-btn ${view === 'post' ? 'active' : ''}`}
            onClick={() => setView('post')}
          >
            Discussions &amp; Voting
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${view === 'chat' ? 'active' : ''}`}
            onClick={() => setView('chat')}
          >
            Private Chat
          </button>

          {currentUser && (
            <label style={{ fontSize: 12.5, color: '#787c7e' }}>
              Acting as:{' '}
              <select
                className="user-select"
                value={currentUser._id}
                onChange={(e) => {
                  const found = users.find((u) => u._id === e.target.value);
                  if (found) setCurrentUser(found);
                }}
              >
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    u/{u.username}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </header>

      <main className="container">
        {error && (
          <div className="error-banner">
            Backend connection note: {error}. Make sure MongoDB Atlas URI is in <code>server/.env</code> and the server is running on port 5000.
          </div>
        )}

        {view === 'chat' && currentUser ? (
          <ChatPanel users={users} currentUser={currentUser} auth={auth} />
        ) : (
          <>
            <div className="post-tabs">
              {posts.map((post) => (
                <button
                  key={post._id}
                  type="button"
                  className={`post-tab ${post._id === selectedPostId ? 'active' : ''}`}
                  onClick={() => setSelectedPostId(post._id)}
                >
                  {post.title.slice(0, 42)}...
                </button>
              ))}
            </div>

            {activePost ? (
              <>
                <article className="post-card">
                  <VoteControls
                    postId={activePost._id}
                    initialScore={activePost.score}
                    auth={auth}
                    onScoreChange={(score) => updateLocalPostScore(activePost._id, score)}
                  />
                  <div className="post-body">
                    <div className="post-meta">
                      <strong>r/WebDevelopment</strong> · Posted by u/
                      {activePost.authorId?.username || 'student'}
                    </div>
                    <h1 className="post-title">{activePost.title}</h1>
                    <p className="post-content">{activePost.content}</p>
                    <div className="post-footer">
                      <span>Score: {activePost.score}</span>
                      <span>Member 4 Vote + Nested Comment Demo</span>
                    </div>
                  </div>
                </article>

                <CommentSection
                  postId={activePost._id}
                  auth={auth}
                  currentUserId={currentUser?._id}
                />
              </>
            ) : (
              !error && <p>Loading CampusReddit demo posts...</p>
            )}
          </>
        )}
      </main>
    </>
  );
}
