import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as communityService from '../services/communityService';
import CommentSection from './CommentSection';
import VoteControls from './VoteControls';

export default function CommunityView({
  community,
  currentUserId,
  onMembership,
  onModerate,
  revision,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const [sort, setSort] = useState('new');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [openPostIds, setOpenPostIds] = useState(() => new Set());

  const [showPostForm, setShowPostForm] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postSubmitting, setPostSubmitting] = useState(false);
  const [postFormError, setPostFormError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError('');

    communityService
      .getCommunityPosts(community._id, { sort, page, limit: 5 }, ctrl.signal)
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
  }, [community._id, sort, page, currentUserId, revision]);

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

  function handleJoinClick() {
    if (!currentUserId) {
      navigate('/login', { state: { from: location } });
      return;
    }
    runAction(() => onMembership(community.isMember));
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

  async function handleCreatePost(e) {
    e.preventDefault();
    if (!postTitle.trim()) {
      setPostFormError('Post title is required');
      return;
    }
    setPostSubmitting(true);
    setPostFormError('');
    try {
      const { post } = await communityService.createPost(community._id, {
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
      }));
      setOpenPostIds((prev) => new Set(prev).add(post._id));
    } catch (err) {
      setPostFormError(err.message);
    } finally {
      setPostSubmitting(false);
    }
  }

  return (
    <>
      <section className="cr-panel cr-hero">
        <div className="cr-banner" />
        <div className="cr-hero-body">
          <div className="cr-hero-title">
            <span className="cr-avatar large">r/</span>
            <div>
              <h1>r/{community.name}</h1>
              {community.title && (
                <p className="cr-muted" style={{ fontWeight: 600 }}>
                  {community.title}
                </p>
              )}
              <p className="cr-muted">
                {community.memberCount}{' '}
                {community.memberCount === 1 ? 'member' : 'members'}
                {community.isModerator ? ' · You are the moderator' : ''}
              </p>
            </div>
            <button
              type="button"
              className={community.isMember ? 'cr-btn-secondary' : 'cr-btn-reddit'}
              disabled={working}
              onClick={handleJoinClick}
            >
              {community.isMember ? 'Leave' : 'Join'}
            </button>
          </div>
          <p style={{ margin: '10px 0 4px' }}>{community.description}</p>
          {!currentUserId && (
            <p className="cr-muted" style={{ margin: 0 }}>
              <Link to="/login" className="cr-author-link">
                Log in
              </Link>{' '}
              or{' '}
              <Link to="/register" className="cr-author-link">
                Sign up
              </Link>{' '}
              to join communities, create posts, vote, or comment.
            </p>
          )}
        </div>
      </section>

      <div className="cr-section-head">
        <h2>Community posts</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {currentUserId && (
            <button
              type="button"
              className="cr-btn-reddit cr-small"
              onClick={() => setShowPostForm((prev) => !prev)}
            >
              {showPostForm ? 'Cancel Post' : '+ New Post'}
            </button>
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

      {showPostForm && currentUserId && (
        <section className="cr-panel cr-form-panel">
          <h3 style={{ marginBottom: 10, fontSize: 16 }}>
            Create a post in r/{community.name}
          </h3>
          {postFormError && (
            <div className="alert alert-error" role="alert">
              {postFormError}
            </div>
          )}
          <form onSubmit={handleCreatePost}>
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
        </section>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <p className="cr-muted">Loading posts...</p>
      ) : result.items.length ? (
        result.items.map((post) => {
          const isOpen = openPostIds.has(post._id);
          const authorObj = typeof post.authorId === 'object' ? post.authorId : null;
          const authorId = authorObj ? authorObj._id : post.authorId;
          const authorName =
            authorObj?.username || `Student ${String(post.authorId).slice(-4)}`;

          return (
            <article className="cr-panel cr-post-card" key={post._id}>
              <VoteControls
                postId={post._id}
                initialScore={post.score}
                onScoreChange={(score) => updateLocalScore(post._id, score)}
              />
              <div className="cr-post-body">
                <div className="cr-post-meta">
                  <strong>r/{community.name}</strong> · Posted by{' '}
                  {authorId ? (
                    <Link to={`/users/${authorId}`} className="cr-author-link">
                      u/{authorName}
                    </Link>
                  ) : (
                    <span>u/{authorName}</span>
                  )}{' '}
                  · {new Date(post.createdAt).toLocaleDateString()}
                </div>
                <h2 className="cr-post-title">{post.title}</h2>
                {post.content && <p className="cr-post-content">{post.content}</p>}
                <div className="cr-post-actions">
                  <button
                    type="button"
                    className="cr-btn-secondary cr-small"
                    onClick={() => toggleComments(post._id)}
                  >
                    {isOpen ? 'Hide comments' : 'View comments'}
                  </button>
                  {community.isModerator && (
                    <button
                      type="button"
                      className="cr-btn-danger cr-small"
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
        <section className="cr-panel" style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>No posts yet</h2>
          <p className="cr-muted" style={{ margin: 0 }}>
            {currentUserId
              ? 'Be the first to start a discussion in this community using "+ New Post" above.'
              : 'Log in to create the first post in this community.'}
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
  );
}
