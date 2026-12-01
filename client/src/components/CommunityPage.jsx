import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import CommentSection from './CommentSection.jsx';
import VoteControls from './VoteControls.jsx';

export default function CommunityPage({
  community,
  auth,
  currentUserId,
  onMembership,
  onModerate,
  revision,
}) {
  const [sort, setSort] = useState('new');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [openPostIds, setOpenPostIds] = useState(() => new Set());

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError('');

    api
      .getCommunityPosts(community._id, sort, page, auth, ctrl.signal)
      .then((data) => {
        if (ctrl.signal.aborted) return;
        setResult(data);
        if (data.items?.length && openPostIds.size === 0) {
          setOpenPostIds(new Set([data.items[0]._id]));
        }
        if (page > 1 && page > Math.max(1, data.totalPages)) {
          setPage(Math.max(1, data.totalPages));
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [community._id, sort, page, auth?.token, revision]);

  async function runAction(fn) {
    if (working) return;
    setWorking(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking(false);
    }
  }

  function handleModerate(type, id) {
    if (working || !window.confirm(`Remove this ${type} from r/${community.name}?`)) return;
    runAction(() => onModerate(type, id));
  }

  function toggleComments(postId) {
    setOpenPostIds((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  }

  function updateLocalScore(postId, newScore) {
    setResult((prev) => ({
      ...prev,
      items: prev.items.map((p) => (p._id === postId ? { ...p, score: newScore } : p)),
    }));
  }

  return (
    <>
      <section className="panel hero">
        <div className="banner" />
        <div className="hero-body">
          <div className="hero-title">
            <span className="avatar large">r/</span>
            <div>
              <h1>r/{community.name}</h1>
              <p className="muted">
                {community.memberCount}{' '}
                {community.memberCount === 1 ? 'member' : 'members'}
                {community.isModerator ? ' · You are the moderator' : ''}
              </p>
            </div>
            <button
              type="button"
              className={community.isMember ? 'btn-secondary' : 'btn-reddit'}
              disabled={!currentUserId || working}
              onClick={() => runAction(() => onMembership(community.isMember))}
            >
              {community.isMember ? 'Leave' : 'Join'}
            </button>
          </div>
          <p style={{ margin: '10px 0 4px' }}>{community.description}</p>
          {!currentUserId && (
            <p className="muted" style={{ margin: 0 }}>
              Select an account in the header to join, create communities, vote, or comment.
            </p>
          )}
        </div>
      </section>

      <div className="section-head">
        <h2>Community posts</h2>
        <label className="sort-label">
          Sort{' '}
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

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <p className="muted">Loading posts...</p>
      ) : result.items.length ? (
        result.items.map((post) => {
          const isOpen = openPostIds.has(post._id);
          const authorName =
            typeof post.authorId === 'object'
              ? post.authorId?.username || 'student'
              : `Student ${String(post.authorId).slice(-4)}`;

          return (
            <article className="panel post-card" key={post._id}>
              <VoteControls
                postId={post._id}
                initialScore={post.score}
                auth={auth}
                onScoreChange={(score) => updateLocalScore(post._id, score)}
              />
              <div className="post-body">
                <div className="post-meta">
                  <strong>r/{community.name}</strong> · Posted by u/{authorName} ·{' '}
                  {new Date(post.createdAt).toLocaleDateString()}
                </div>
                <h2 className="post-title">{post.title}</h2>
                <p className="post-content">{post.content}</p>
                <div className="post-actions">
                  <button
                    type="button"
                    className="btn-secondary small"
                    onClick={() => toggleComments(post._id)}
                  >
                    {isOpen ? 'Hide comments' : 'View comments'}
                  </button>
                  {community.isModerator && (
                    <button
                      type="button"
                      className="btn-danger small"
                      disabled={working}
                      onClick={() => handleModerate('post', post._id)}
                    >
                      Remove post (Mod)
                    </button>
                  )}
                </div>

                {isOpen && (
                  <CommentSection
                    postId={post._id}
                    auth={auth}
                    currentUserId={currentUserId}
                    isModerator={community.isModerator}
                    onModerateRemove={(commentId) => handleModerate('comment', commentId)}
                    revision={revision}
                  />
                )}
              </div>
            </article>
          );
        })
      ) : (
        <section className="panel" style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 6px' }}>No posts yet</h2>
          <p className="muted" style={{ margin: 0 }}>
            Member 3 post creation will populate new communities here.
          </p>
        </section>
      )}

      <div className="pagination">
        <button
          type="button"
          className="btn-secondary"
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
          className="btn-secondary"
          disabled={page >= result.totalPages || loading}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
