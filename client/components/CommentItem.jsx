import { useState } from 'react';
import { Link } from 'react-router-dom';
import CommentForm from './CommentForm';

function formatRelativeTime(isoDate) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

/**
 * Recursive Reddit comment item (Member 4 + Member 2 moderation integration).
 * Moderated comments show `[removed by moderator]` while preserving nested replies.
 */
export default function CommentItem({
  comment,
  currentUserId,
  isModerator = false,
  onReply,
  onEdit,
  onDelete,
  onModerateRemove,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const isRemoved = Boolean(comment.removedAt);
  const authorObj = typeof comment.authorId === 'object' ? comment.authorId : null;
  const authorId = authorObj ? authorObj._id : comment.authorId;
  const authorName = authorObj?.username || 'student';
  const isOwner = Boolean(
    !isRemoved && currentUserId && authorId && String(authorId) === String(currentUserId)
  );
  const replies = comment.replies || [];

  async function handleReplySubmit(text) {
    await onReply(comment._id, text);
    setIsReplying(false);
  }

  async function handleEditSubmit(text) {
    await onEdit(comment._id, text);
    setIsEditing(false);
  }

  return (
    <div className="comment-node">
      <div
        className="thread-gutter"
        onClick={() => setCollapsed((prev) => !prev)}
        title={collapsed ? 'Expand thread' : 'Collapse thread'}
      >
        <div className="thread-line" />
      </div>

      <div className="comment-main">
        <div className="comment-header">
          {isRemoved ? (
            <span className="comment-author" style={{ color: '#787c7e' }}>
              [removed]
            </span>
          ) : authorId ? (
            <Link to={`/users/${authorId}`} className="comment-author-link">
              u/{authorName}
            </Link>
          ) : (
            <span className="comment-author">u/{authorName}</span>
          )}
          <span>· {formatRelativeTime(comment.createdAt)}</span>
          {!isRemoved && comment.isEdited && <span>(edited)</span>}
          {collapsed && (
            <button type="button" className="action-link" onClick={() => setCollapsed(false)}>
              [+] Expand ({replies.length} {replies.length === 1 ? 'reply' : 'replies'})
            </button>
          )}
        </div>

        {!collapsed && (
          <>
            {isRemoved ? (
              <div className="comment-text" style={{ color: '#787c7e', fontStyle: 'italic' }}>
                [removed by moderator]
              </div>
            ) : isEditing ? (
              <div style={{ marginTop: 6 }}>
                <CommentForm
                  initialValue={comment.content}
                  submitLabel="Save"
                  onSubmit={handleEditSubmit}
                  onCancel={() => setIsEditing(false)}
                />
              </div>
            ) : (
              <div className="comment-text">{comment.content}</div>
            )}

            {!isRemoved && (
              <div className="comment-actions">
                {currentUserId && (
                  <button
                    type="button"
                    className="action-link"
                    onClick={() => {
                      setIsReplying((prev) => !prev);
                      setIsEditing(false);
                    }}
                  >
                    Reply
                  </button>
                )}
                {isOwner && (
                  <>
                    <button
                      type="button"
                      className="action-link"
                      onClick={() => {
                        setIsEditing((prev) => !prev);
                        setIsReplying(false);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="action-link danger"
                      onClick={() => onDelete(comment._id)}
                    >
                      Delete
                    </button>
                  </>
                )}
                {isModerator && onModerateRemove && (
                  <button
                    type="button"
                    className="action-link danger"
                    onClick={() => onModerateRemove(comment._id)}
                  >
                    Remove (Mod)
                  </button>
                )}
              </div>
            )}

            {isReplying && !isRemoved && (
              <div style={{ marginTop: 8 }}>
                <CommentForm
                  placeholder={`Reply to u/${authorName}...`}
                  submitLabel="Reply"
                  onSubmit={handleReplySubmit}
                  onCancel={() => setIsReplying(false)}
                />
              </div>
            )}

            {replies.map((child) => (
              <CommentItem
                key={child._id}
                comment={child}
                currentUserId={currentUserId}
                isModerator={isModerator}
                onReply={onReply}
                onEdit={onEdit}
                onDelete={onDelete}
                onModerateRemove={onModerateRemove}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}
