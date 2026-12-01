import { useEffect, useState } from 'react';
import { api } from './api/client.js';
import ChatPanel from './components/ChatPanel.jsx';
import CommunityPage from './components/CommunityPage.jsx';
import CreateCommunity from './components/CreateCommunity.jsx';
import Sidebar from './components/Sidebar.jsx';

export default function App() {
  const [users, setUsers] = useState([]);
  const [session, setSession] = useState(null);
  const [communities, setCommunities] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState('communities'); // 'communities' | 'chat'
  const [revision, setRevision] = useState(0);
  const [switching, setSwitching] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const token = session?.token || '';
  const auth = token ? { token } : {};
  const currentUser = session?.user || null;

  // Bootstrap demo accounts & auto-login first student for immediate testing
  useEffect(() => {
    api
      .fetchDevBootstrap()
      .then(async ({ users: seededUsers }) => {
        setUsers(seededUsers || []);
        if (seededUsers?.length) {
          const authSession = await api.loginDevUser(seededUsers[0]._id);
          setSession(authSession);
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  // Load communities whenever JWT token changes
  useEffect(() => {
    const ctrl = new AbortController();
    setLoaded(false);

    api
      .getCommunities(token ? { token } : {}, ctrl.signal)
      .then((rows) => {
        if (ctrl.signal.aborted) return;
        setCommunities(rows);
        setSelectedId((prev) =>
          rows.some((c) => c._id === prev) ? prev : rows[0]?._id || null
        );
        setLoaded(true);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
          setLoaded(true);
        }
      });

    return () => ctrl.abort();
  }, [token]);

  async function switchAccount(userId) {
    setSwitching(true);
    setError('');
    try {
      setSession(userId ? await api.loginDevUser(userId) : null);
      setCreating(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSwitching(false);
    }
  }

  function upsertCommunity(updated) {
    setCommunities((old) =>
      [...old.filter((c) => c._id !== updated._id), updated].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    );
  }

  async function handleCreateCommunity(body) {
    const created = await api.createCommunity(body, auth);
    upsertCommunity(created);
    setSelectedId(created._id);
    setCreating(false);
  }

  async function handleMembership(leaving) {
    const updated = await (leaving
      ? api.leaveCommunity(selectedId, auth)
      : api.joinCommunity(selectedId, auth));
    upsertCommunity(updated);
  }

  async function handleModerate(type, itemId) {
    await api.moderateItem(selectedId, type, itemId, auth);
    setRevision((r) => r + 1);
  }

  const currentCommunity = communities.find((c) => c._id === selectedId);

  return (
    <>
      <header className="navbar">
        <div
          className="nav-brand"
          onClick={() => {
            setView('communities');
            setCreating(false);
          }}
        >
          <div className="snoo-dot">r/</div>
          <span>
            Campus<span style={{ color: '#c73b0c' }}>Reddit</span>
          </span>
        </div>

        <div className="nav-right">
          <button
            type="button"
            className={`nav-pill-btn ${view === 'communities' ? 'active' : ''}`}
            onClick={() => setView('communities')}
          >
            Communities &amp; Feed
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${view === 'chat' ? 'active' : ''}`}
            disabled={!currentUser}
            onClick={() => setView('chat')}
          >
            Private Chat
          </button>

          <label style={{ fontSize: 12.5, color: '#5b6a72' }}>
            Account:{' '}
            <select
              className="user-select"
              disabled={switching}
              value={currentUser?._id || ''}
              onChange={(e) => switchAccount(e.target.value)}
            >
              <option value="">Guest</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  u/{u.username}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {view === 'chat' && currentUser ? (
        <main className="container" style={{ maxWidth: 980, margin: '20px auto', padding: '0 16px' }}>
          <ChatPanel users={users} currentUser={currentUser} auth={auth} />
        </main>
      ) : (
        <div className="layout">
          <Sidebar
            communities={communities}
            selected={selectedId}
            loggedIn={Boolean(token) && !switching && loaded}
            onSelect={(id) => {
              setSelectedId(id);
              setCreating(false);
            }}
            onCreate={() => setCreating(true)}
          />

          <main>
            {error && (
              <div className="error-banner" role="alert">
                {error}
              </div>
            )}

            {!loaded || switching ? (
              <p className="muted">Loading CampusReddit...</p>
            ) : creating ? (
              <CreateCommunity
                key={currentUser?._id}
                onCreate={handleCreateCommunity}
                onClose={() => setCreating(false)}
              />
            ) : currentCommunity ? (
              <CommunityPage
                key={`${currentCommunity._id}:${currentUser?._id || 'guest'}`}
                community={currentCommunity}
                auth={auth}
                currentUserId={currentUser?._id}
                onMembership={handleMembership}
                onModerate={handleModerate}
                revision={revision}
              />
            ) : (
              <section className="panel" style={{ padding: 22 }}>
                <h1>Welcome to CampusReddit</h1>
                <p className="muted">Select an account above to create your first community.</p>
              </section>
            )}
          </main>

          <aside className="about panel">
            <h3>Integrated Team Build</h3>
            <p className="muted">
              Member 2 (Communities &amp; Moderation) + Member 4 (Voting, Nested Threads &amp; Socket.IO Chat).
            </p>
            <hr />
            <p style={{ fontSize: 13 }}>
              <strong>Tip:</strong> <code>u/sara</code> created <code>r/WebDevelopment</code>;{' '}
              <code>u/yahia</code> created <code>r/CampusLife</code>. Switch accounts above to test
              moderator permissions, voting concurrency, and private DMs!
            </p>
            <a href="http://localhost:5000/api-docs" target="_blank" rel="noreferrer">
              Open Swagger API Docs ↗
            </a>
          </aside>
        </div>
      )}
    </>
  );
}
