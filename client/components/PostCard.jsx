import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as postService from '../services/postService';
import CommentSection from './CommentSection';
import VoteControls from './VoteControls';

export default function PostCard({
  post,
  communityName,
  currentUserId,
  isModerator = false,
  isDetail = false,
  commentsOpen = false,
  onToggleComments,
  onScoreChange,
  onUpdated,
  onDeleted,
  onModerateRemove,
  revision = 0,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(post.title || '');
  const [editContent, setEditContent] = useState(post.content || '');
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState('');

  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    setEditTitle(post.title || '');
    setEditContent(post.content || '');
  }, [post._id, post.title, post.content]);

  const authorObj = typeof post.authorId === 'object' && post.authorId ? post.authorId : null;
  const authorId = authorObj ? authorObj._id : post.authorId;
  const authorName =
    authorObj?.username || (authorId ? `Student ${String(authorId).slice(-4)}` : 'student');

  const communityObj =
    typeof post.communityId === 'object' && post.communityId ? post.communityId : null;
  const resolvedCommunityId = communityObj ? communityObj._id : post.communityId;
  const resolvedCommunityName = communityName || communityObj?.name || 'community';

  const isAuthor = Boolean(
    currentUserId && authorId && String(authorId) === String(currentUserId)
  );
  const showComments = isDetail || commentsOpen;
  const commentCount =
    typeof post.commentCount === 'number' ? post.commentCount : null;

  async function handleSaveEdit(e) {
    e.preventDefault();
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setEditError('Post title is required');
      return;
    }

    setSaving(true);
    setEditError('');
    try {
      const data = await postService.updatePost(post._id, {
        title: trimmedTitle,
        content: editContent.trim(),
      });
      setIsEditing(false);
      if (onUpdated && data.post) {
        onUpdated(data.post);
      }
    } catch (err) {
      setEditError(err.message || 'Failed to update post');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (deleting) return;
    if (!window.confirm('Delete this post permanently along with its votes and comments?')) {
      return;
    }

    setDeleting(true);
    setActionError('');
    try {
      await postService.deletePost(post._id);
      if (onDeleted) {
        onDeleted(post._id);
      }
    } catch (err) {
      setActionError(err.message || 'Failed to delete post');
      setDeleting(false);
    }
  }

  async function handleSummarize() {
    if (!currentUserId) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (summaryLoading) return;

    if (summary && showSummary) {
      setShowSummary(false);
      return;
    }
    if (summary && !showSummary) {
      setShowSummary(true);
      return;
    }

    setSummaryLoading(true);
    setSummaryError('');
    setShowSummary(true);
    try {
      const data = await postService.summarizePost(post._id);
      setSummary(data);
    } catch (err) {
      setSummaryError(err.message || 'Failed to generate AI summary');
    } finally {
      setSummaryLoading(false);
    }
  }

  const createdDate = post.createdAt
    ? new Date(post.createdAt).toLocaleDateString()
    : '';

  const contentText = post.content || '';
  const shouldPreview = !isDetail && contentText.length > 600;
  const displayedContent = shouldPreview
    ? `${contentText.slice(0, 600)}...`
    : contentText;

  return (
    <article className="cr-panel cr-post-card">
      <VoteControls
        postId={post._id}
        initialScore={post.score}
        onScoreChange={onScoreChange}
      />
      <div className="cr-post-body">
        <div className="cr-post-meta">
          {resolvedCommunityId ? (
            <Link
              to={`/communities/${resolvedCommunityId}`}
              className="cr-community-meta-link"
            >
              r/{resolvedCommunityName}
            </Link>
          ) : (
            <strong>r/{resolvedCommunityName}</strong>
          )}{' '}
          · Posted by{' '}
          {authorId ? (
            <Link to={`/users/${authorId}`} className="cr-author-link">
              u/{authorName}
            </Link>
          ) : (
            <span>u/{authorName}</span>
          )}{' '}
          {createdDate && `· ${createdDate}`}
          {post.isEdited && <span className="cr-edited-tag"> · (edited)</span>}
        </div>

        {isEditing ? (
          <form className="cr-edit-form" onSubmit={handleSaveEdit}>
            {editError && (
              <div className="alert alert-error" role="alert">
                {editError}
              </div>
            )}
            <label className="cr-field-label">
              Title
              <input
                className="cr-input"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={200}
                required
              />
            </label>
            <label className="cr-field-label">
              Content <small>Optional</small>
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                maxLength={10000}
                rows={isDetail ? 6 : 4}
              />
            </label>
            <div className="form-actions">
              <button
                type="button"
                className="cr-btn-ghost cr-small"
                onClick={() => {
                  setIsEditing(false);
                  setEditTitle(post.title || '');
                  setEditContent(post.content || '');
                  setEditError('');
                }}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cr-btn-reddit cr-small"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        ) : (
          <>
            {isDetail ? (
              <h1 className="cr-post-title cr-post-title-detail">{post.title}</h1>
            ) : (
              <h2 className="cr-post-title">
                <Link to={`/posts/${post._id}`} className="cr-post-title-link">
                  {post.title}
                </Link>
              </h2>
            )}
            {displayedContent && (
              <p className="cr-post-content">
                {displayedContent}
                {shouldPreview && (
                  <>
                    {' '}
                    <Link to={`/posts/${post._id}`} className="cr-author-link">
                      Read full post
                    </Link>
                  </>
                )}
              </p>
            )}
          </>
        )}

        {actionError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 8 }}>
            {actionError}
          </div>
        )}

        <div className="cr-post-actions">
          {isDetail ? (
            <span className="cr-meta-pill">
              {commentCount !== null
                ? `${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`
                : 'Comments'}
            </span>
          ) : onToggleComments ? (
            <button
              type="button"
              className="cr-btn-secondary cr-small"
              onClick={onToggleComments}
            >
              {commentsOpen ? 'Hide comments' : 'Comments'}
              {commentCount !== null ? ` (${commentCount})` : ''}
            </button>
          ) : (
            <Link to={`/posts/${post._id}`} className="cr-btn-secondary cr-small cr-link-btn">
              Comments{commentCount !== null ? ` (${commentCount})` : ''}
            </Link>
          )}

          <button
            type="button"
            className="cr-btn-ai cr-small"
            onClick={handleSummarize}
            disabled={summaryLoading}
          >
            {summaryLoading
              ? 'Summarizing...'
              : summary && showSummary
                ? 'Hide AI Summary'
                : '✨ Summarize Post'}
          </button>

          {!isDetail && (
            <Link to={`/posts/${post._id}`} className="cr-btn-ghost cr-small cr-link-btn">
              Open
            </Link>
          )}

          {isAuthor && !isEditing && (
            <>
              <button
                type="button"
                className="cr-btn-ghost cr-small"
                onClick={() => setIsEditing(true)}
                disabled={deleting}
              >
                Edit
              </button>
              <button
                type="button"
                className="cr-btn-danger cr-small"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </>
          )}

          {isModerator && onModerateRemove && (
            <button
              type="button"
              className="cr-btn-danger cr-small"
              onClick={() => onModerateRemove('post', post._id)}
            >
              Remove post (Mod)
            </button>
          )}
        </div>

        {showSummary && (
          <div className="cr-ai-summary" role="region" aria-label="AI Post Summary">
            <div className="cr-ai-summary-head">
              <span className="cr-ai-badge">
                AI Summary
                {summary?.provider ? ` · ${summary.provider}` : ''}
              </span>
              <button
                type="button"
                className="cr-btn-ghost cr-small"
                onClick={() => setShowSummary(false)}
              >
                Hide
              </button>
            </div>
            {summaryLoading && (
              <p className="cr-muted" style={{ margin: '6px 0 0' }}>
                Generating summary from post content...
              </p>
            )}
            {!summaryLoading && summaryError && (
              <p className="cr-ai-error">{summaryError}</p>
            )}
            {!summaryLoading && !summaryError && summary?.summary && (
              <p className="cr-ai-summary-text">{summary.summary}</p>
            )}
          </div>
        )}

        {showComments && (
          <CommentSection
            postId={post._id}
            currentUserId={currentUserId}
            isModerator={isModerator}
            onModerateRemove={
              onModerateRemove
                ? (commentId) => onModerateRemove('comment', commentId)
                : undefined
            }
            revision={revision}
          />
        )}
      </div>
    </article>
  );
}
