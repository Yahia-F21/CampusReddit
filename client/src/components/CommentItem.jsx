import { useState } from 'react';
import CommentForm from './CommentForm.jsx';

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
 * Recursive Reddit comment item (Member 4).
 * Renders its own content, inline reply/edit controls, and child replies recursively.
 */
export default function CommentItem({
  comment,
  currentUserId,
  onReply,
  onEdit,
  onDelete,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const authorObj = typeof comment.authorId === 'object' ? comment.authorId : null;
  const authorId = authorObj ? authorObj._id : comment.authorId;
  const authorName = authorObj?.username || 'student';
  const isOwner = Boolean(currentUserId && String(authorId) === String(currentUserId));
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
          <span className="comment-author">u/{authorName}</span>
          <span>· {formatRelativeTime(comment.createdAt)}</span>
          {comment.isEdited && <span>(edited)</span>}
          {collapsed && (
            <button type="button" className="action-link" onClick={() => setCollapsed(false)}>
              [+] Expand ({replies.length} {replies.length === 1 ? 'reply' : 'replies'})
            </button>
          )}
        </div>

        {!collapsed && (
          <>
            {isEditing ? (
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
            </div>

            {isReplying && (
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
                onReply={onReply}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}
