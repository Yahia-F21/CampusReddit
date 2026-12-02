import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import CommunityView from '../components/CommunityView';
import CreateCommunity from '../components/CreateCommunity';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../contexts/AuthContext';
import { API_BASE_URL } from '../services/apiClient';
import * as communityService from '../services/communityService';
import '../styles/Communities.css';

function getApiDocsUrl() {
  try {
    return `${new URL(API_BASE_URL, window.location.origin).origin}/api-docs`;
  } catch {
    return 'http://localhost:5000/api-docs';
  }
}

export default function CommunitiesPage() {
  const { id: routeCommunityId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const [communities, setCommunities] = useState([]);
  const [selectedId, setSelectedId] = useState(routeCommunityId || null);
  const [creating, setCreating] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (routeCommunityId) {
      setSelectedId(routeCommunityId);
      setCreating(false);
    }
  }, [routeCommunityId]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoaded(false);
    setError('');

    communityService
      .getCommunities(false, ctrl.signal)
      .then((rows) => {
        if (ctrl.signal.aborted) return;
        setCommunities(rows);
        setSelectedId((prev) => {
          if (routeCommunityId && rows.some((c) => c._id === routeCommunityId)) {
            return routeCommunityId;
          }
          if (prev && rows.some((c) => c._id === prev)) {
            return prev;
          }
          return rows[0]?._id || null;
        });
        setLoaded(true);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
          setLoaded(true);
        }
      });

    return () => ctrl.abort();
  }, [user?._id, routeCommunityId]);

  function upsertCommunity(updated) {
    setCommunities((old) =>
      [...old.filter((c) => c._id !== updated._id), updated].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    );
  }

  function handleSelectCommunity(communityId) {
    setSelectedId(communityId);
    setCreating(false);
    navigate(`/communities/${communityId}`);
  }

  function handleStartCreate() {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setCreating(true);
  }

  async function handleCreateCommunity(body) {
    const created = await communityService.createCommunity(body);
    upsertCommunity(created);
    setSelectedId(created._id);
    setCreating(false);
    navigate(`/communities/${created._id}`);
  }

  async function handleMembership(leaving) {
    if (!selectedId) return;
    const updated = await (leaving
      ? communityService.leaveCommunity(selectedId)
      : communityService.joinCommunity(selectedId));
    upsertCommunity(updated);
  }

  async function handleModerate(type, itemId) {
    if (!selectedId) return;
    await communityService.moderateItem(selectedId, type, itemId);
    setRevision((r) => r + 1);
  }

  const currentCommunity = communities.find((c) => c._id === selectedId);

  return (
    <div className="cr-layout">
      <Sidebar
        communities={communities}
        selectedId={selectedId}
        isAuthenticated={isAuthenticated}
        onSelect={handleSelectCommunity}
        onCreate={handleStartCreate}
      />

      <main>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {!loaded ? (
          <div className="page-loading">
            <div className="spinner" aria-label="Loading communities" />
            <p>Loading CampusReddit...</p>
          </div>
        ) : creating ? (
          <CreateCommunity
            onCreate={handleCreateCommunity}
            onClose={() => setCreating(false)}
          />
        ) : currentCommunity ? (
          <CommunityView
            key={`${currentCommunity._id}:${user?._id || 'guest'}`}
            community={currentCommunity}
            currentUserId={user?._id || null}
            onMembership={handleMembership}
            onModerate={handleModerate}
            revision={revision}
          />
        ) : (
          <section className="cr-panel" style={{ padding: 24 }}>
            <h1 style={{ marginBottom: 8 }}>Welcome to CampusReddit</h1>
            <p className="cr-muted" style={{ marginBottom: 16 }}>
              {isAuthenticated
                ? 'Create your first campus community using the button on the left.'
                : 'Log in or sign up to create your first community and start discussions.'}
            </p>
            {!isAuthenticated && (
              <div style={{ display: 'flex', gap: 10 }}>
                <Link to="/register" className="btn-primary">
                  Create Account
                </Link>
                <Link to="/login" className="btn-secondary">
                  Log In
                </Link>
              </div>
            )}
          </section>
        )}
      </main>

      <aside className="cr-about cr-panel">
        <h3>CampusReddit Hub</h3>
        <p className="cr-muted">
          Explore communities, vote on posts, join nested discussions, and message classmates in
          real time.
        </p>
        <hr />
        <div className="cr-about-links">
          <Link to="/search">Search users &amp; communities &rarr;</Link>
          {isAuthenticated ? (
            <>
              <Link to="/chat">Open Private Chat &rarr;</Link>
              <Link to="/profile">View Your Profile &rarr;</Link>
            </>
          ) : (
            <Link to="/login">Log in to join &amp; post &rarr;</Link>
          )}
          <a href={getApiDocsUrl()} target="_blank" rel="noreferrer">
            Swagger API Docs ↗
          </a>
        </div>
      </aside>
    </div>
  );
}
