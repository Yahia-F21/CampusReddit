import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import CreateCommunity from '../components/CreateCommunity';
import PostCard from '../components/PostCard';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../contexts/AuthContext';
import { API_BASE_URL } from '../services/apiClient';
import * as communityService from '../services/communityService';
import * as postService from '../services/postService';
import '../styles/Communities.css';

function getApiDocsUrl() {
  try {
    return `${new URL(API_BASE_URL, window.location.origin).origin}/api-docs`;
  } catch {
    return 'http://localhost:5000/api-docs';
  }
}

export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const [communities, setCommunities] = useState([]);
  const [creatingCommunity, setCreatingCommunity] = useState(false);

  const [feedScope, setFeedScope] = useState('all');
  const [sort, setSort] = useState('new');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], totalPages: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [openPostIds, setOpenPostIds] = useState(() => new Set());

  const [showPostForm, setShowPostForm] = useState(false);
  const [selectedCommunityId, setSelectedCommunityId] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postSubmitting, setPostSubmitting] = useState(false);
  const [postFormError, setPostFormError] = useState('');

  useEffect(() => {
    if (!isAuthenticated && feedScope === 'joined') {
      setFeedScope('all');
      setPage(1);
    }
  }, [isAuthenticated, feedScope]);

  useEffect(() => {
    const ctrl = new AbortController();
    communityService
      .getCommunities(false, ctrl.signal)
      .then((rows) => {
        if (ctrl.signal.aborted) return;
        setCommunities(rows);
        setSelectedCommunityId((prev) => {
          if (prev && rows.some((c) => c._id === prev)) return prev;
          return rows[0]?._id || '';
        });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [user?._id]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError('');

    postService
      .getPosts(
        { sort, page, limit: 10, joined: isAuthenticated && feedScope === 'joined' },
        ctrl.signal
      )
      .then((data) => {
        if (ctrl.signal.aborted) return;
        setResult(data);
        if (page > 1 && page > Math.max(1, data.totalPages)) {
          setPage(Math.max(1, data.totalPages));
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Failed to load feed');
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [sort, page, feedScope, isAuthenticated, user?._id, revision]);

  function handleSelectCommunity(communityId) {
    navigate(`/communities/${communityId}`);
  }

  function handleStartCreateCommunity() {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setCreatingCommunity(true);
  }

  async function handleCreateCommunity(body) {
    const created = await communityService.createCommunity(body);
    setCommunities((old) =>
      [...old.filter((c) => c._id !== created._id), created].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    );
    setSelectedCommunityId(created._id);
    setCreatingCommunity(false);
    navigate(`/communities/${created._id}`);
  }

  function toggleComments(postId) {
    setOpenPostIds((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  }

  function handleScoreChange(postId, newScore) {
    setResult((prev) => ({
      ...prev,
      items: prev.items.map((p) => (p._id === postId ? { ...p, score: newScore } : p)),
    }));
  }

  function handlePostUpdated(updatedPost) {
    setResult((prev) => ({
      ...prev,
      items: prev.items.map((p) => (p._id === updatedPost._id ? updatedPost : p)),
    }));
  }

  function handlePostDeleted(postId) {
    setResult((prev) => ({
      ...prev,
      items: prev.items.filter((p) => p._id !== postId),
      total: Math.max(0, (prev.total || 0) - 1),
    }));
  }

  async function handleModerate(communityId, type, itemId) {
    if (!communityId || !window.confirm(`Remove this ${type} as moderator?`)) return;
    try {
      await communityService.moderateItem(communityId, type, itemId);
      setRevision((r) => r + 1);
    } catch (err) {
      setError(err.message || `Failed to remove ${type}`);
    }
  }

  async function handleCreatePost(e) {
    e.preventDefault();
    if (!selectedCommunityId) {
      setPostFormError('Please choose a community first.');
      return;
    }
    if (!postTitle.trim()) {
      setPostFormError('Post title is required.');
      return;
    }

    setPostSubmitting(true);
    setPostFormError('');
    try {
      const { post } = await postService.createPost({
        communityId: selectedCommunityId,
        title: postTitle.trim(),
        content: postContent.trim(),
      });
      setPostTitle('');
      setPostContent('');
      setShowPostForm(false);
      setSort('new');
      setPage(1);
      setResult((prev) => ({
        ...prev,
        items: [post, ...prev.items],
        total: (prev.total || 0) + 1,
      }));
    } catch (err) {
      setPostFormError(err.message || 'Failed to publish post');
    } finally {
      setPostSubmitting(false);
    }
  }

  return (
    <div className="cr-layout">
      <Sidebar
        communities={communities}
        selectedId={null}
        isAuthenticated={isAuthenticated}
        onSelect={handleSelectCommunity}
        onCreate={handleStartCreateCommunity}
      />

      <main>
        {creatingCommunity ? (
          <CreateCommunity
            onCreate={handleCreateCommunity}
            onClose={() => setCreatingCommunity(false)}
          />
        ) : (
          <>
            <div className="cr-panel cr-feed-toolbar">
              <div className="cr-feed-tabs" role="tablist" aria-label="Feed filter">
                <button
                  type="button"
                  role="tab"
                  aria-selected={feedScope === 'all'}
                  className={feedScope === 'all' ? 'cr-feed-tab active' : 'cr-feed-tab'}
                  onClick={() => {
                    setFeedScope('all');
                    setPage(1);
                  }}
                >
                  All Posts
                </button>
                {isAuthenticated && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={feedScope === 'joined'}
                    className={feedScope === 'joined' ? 'cr-feed-tab active' : 'cr-feed-tab'}
                    onClick={() => {
                      setFeedScope('joined');
                      setPage(1);
                    }}
                  >
                    Joined
                  </button>
                )}
              </div>

              <div className="cr-feed-controls">
                {isAuthenticated ? (
                  <button
                    type="button"
                    className="cr-btn-reddit cr-small"
                    onClick={() => setShowPostForm((prev) => !prev)}
                  >
                    {showPostForm ? 'Cancel Post' : '+ New Post'}
                  </button>
                ) : (
                  <Link to="/login" className="cr-btn-reddit cr-small cr-link-btn">
                    Log in to Post
                  </Link>
                )}
                <label className="cr-sort-label">
                  Sort
                  <select
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="new">New</option>
                    <option value="top">Top</option>
                  </select>
                </label>
              </div>
            </div>

            {showPostForm && isAuthenticated && (
              <section className="cr-panel cr-form-panel">
                <h2 style={{ marginBottom: 10, fontSize: 16 }}>Create a post</h2>
                {communities.length === 0 ? (
                  <p className="cr-muted" style={{ margin: 0 }}>
                    No communities exist yet. Create a community from the sidebar first.
                  </p>
                ) : (
                  <form onSubmit={handleCreatePost}>
                    {postFormError && (
                      <div className="alert alert-error" role="alert">
                        {postFormError}
                      </div>
                    )}
                    <label className="cr-field-label">
                      Community
                      <select
                        className="cr-input"
                        value={selectedCommunityId}
                        onChange={(e) => setSelectedCommunityId(e.target.value)}
                        required
                      >
                        {communities.map((c) => (
                          <option key={c._id} value={c._id}>
                            r/{c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="cr-field-label">
                      Title
                      <input
                        className="cr-input"
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        placeholder="An interesting title..."
                        maxLength={200}
                        required
                      />
                    </label>
                    <label className="cr-field-label">
                      Content <small>Optional</small>
                      <textarea
                        value={postContent}
                        onChange={(e) => setPostContent(e.target.value)}
                        placeholder="Share details, questions, or study notes..."
                        maxLength={10000}
                        rows={4}
                      />
                    </label>
                    <div className="form-actions">
                      <button
                        type="button"
                        className="cr-btn-ghost"
                        onClick={() => setShowPostForm(false)}
                        disabled={postSubmitting}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="cr-btn-reddit"
                        disabled={postSubmitting}
                      >
                        {postSubmitting ? 'Posting...' : 'Publish Post'}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            {loading ? (
              <div className="page-loading">
                <div className="spinner" aria-label="Loading feed" />
                <p>Loading CampusReddit feed...</p>
              </div>
            ) : result.items.length ? (
              result.items.map((post) => {
                const communityObj =
                  typeof post.communityId === 'object' && post.communityId
                    ? post.communityId
                    : null;
                const communityId = communityObj ? communityObj._id : post.communityId;
                const isModerator = Boolean(
                  user?._id &&
                    communityObj?.creatorId &&
                    String(communityObj.creatorId) === String(user._id)
                );

                return (
                  <PostCard
                    key={post._id}
                    post={post}
                    communityName={communityObj?.name}
                    currentUserId={user?._id || null}
                    isModerator={isModerator}
                    commentsOpen={openPostIds.has(post._id)}
                    onToggleComments={() => toggleComments(post._id)}
                    onScoreChange={(score) => handleScoreChange(post._id, score)}
                    onUpdated={handlePostUpdated}
                    onDeleted={handlePostDeleted}
                    onModerateRemove={(type, itemId) =>
                      handleModerate(communityId, type, itemId)
                    }
                    revision={revision}
                  />
                );
              })
            ) : (
              <section className="cr-panel" style={{ padding: 24 }}>
                <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>
                  {feedScope === 'joined'
                    ? 'No posts from joined communities yet'
                    : 'No posts yet'}
                </h2>
                <p className="cr-muted" style={{ margin: 0 }}>
                  {feedScope === 'joined'
                    ? 'Join a community from the sidebar or switch back to All Posts.'
                    : isAuthenticated
                      ? 'Be the first to share a question or study guide using "+ New Post" above.'
                      : 'Log in or create an account to start a discussion.'}
                </p>
              </section>
            )}

            <div className="cr-pagination">
              <button
                type="button"
                className="cr-btn-secondary"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span>
                Page {page} of {Math.max(1, result.totalPages)}
              </span>
              <button
                type="button"
                className="cr-btn-secondary"
                disabled={page >= result.totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </main>

      <aside className="cr-about cr-panel">
        <h3>CampusReddit Hub</h3>
        <p className="cr-muted">
          Your campus feed across communities. Vote on posts, read AI summaries, join nested
          discussions, and message classmates in real time.
        </p>
        <hr />
        <div className="cr-about-links">
          <Link to="/communities">Browse Communities &rarr;</Link>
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
