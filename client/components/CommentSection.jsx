import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as discussionService from '../services/discussionService';
import CommentForm from './CommentForm';
import CommentItem from './CommentItem';

function insertReplyIntoTree(nodes, parentId, newComment) {
  return nodes.map((node) => {
    if (node._id === parentId) {
      return { ...node, replies: [...(node.replies || []), newComment] };
    }
    if (node.replies?.length) {
      return { ...node, replies: insertReplyIntoTree(node.replies, parentId, newComment) };
    }
    return node;
  });
}

function updateCommentInTree(nodes, updated) {
  return nodes.map((node) => {
    if (node._id === updated._id) {
      return { ...updated, replies: node.replies || [] };
    }
    if (node.replies?.length) {
      return { ...node, replies: updateCommentInTree(node.replies, updated) };
    }
    return node;
  });
}

function removeCommentFromTree(nodes, deletedId) {
  return nodes
    .filter((node) => node._id !== deletedId)
    .map((node) =>
      node.replies?.length
        ? { ...node, replies: removeCommentFromTree(node.replies, deletedId) }
        : node
    );
}

/**
 * Full post discussion container (Member 4 + Member 2 moderator hooks).
 */
export default function CommentSection({
  postId,
  currentUserId,
  isModerator = false,
  onModerateRemove,
  revision = 0,
}) {
  const [comments, setComments] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError('');

    discussionService
      .getComments(postId, ctrl.signal)
      .then((data) => {
        if (ctrl.signal.aborted) return;
        setComments(data.comments || []);
        setTotalCount(data.totalCount || 0);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [postId, revision]);

  async function handleCreateTopLevel(content) {
    const { comment } = await discussionService.createComment(postId, {
      content,
      parentCommentId: null,
    });
    setComments((prev) => [...prev, comment]);
    setTotalCount((prev) => prev + 1);
  }

  async function handleReply(parentCommentId, content) {
    const { comment } = await discussionService.createComment(postId, {
      content,
      parentCommentId,
    });
    setComments((prev) => insertReplyIntoTree(prev, parentCommentId, comment));
    setTotalCount((prev) => prev + 1);
  }

  async function handleEdit(commentId, content) {
    const { comment } = await discussionService.updateComment(commentId, content);
    setComments((prev) => updateCommentInTree(prev, comment));
  }

  async function handleDelete(commentId) {
    setError('');
    try {
      const res = await discussionService.deleteComment(commentId);
      setComments((prev) => removeCommentFromTree(prev, commentId));
      setTotalCount((prev) => Math.max(0, prev - (res.deletedCount || 1)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="comments-wrap">
      {error && <div className="alert alert-error">{error}</div>}

      {currentUserId ? (
        <CommentForm
          placeholder="Add a comment to the discussion..."
          submitLabel="Comment"
          onSubmit={handleCreateTopLevel}
        />
      ) : (
        <p className="cr-muted" style={{ margin: '6px 0' }}>
          <Link to="/login" className="cr-author-link">
            Log in
          </Link>{' '}
          to vote, comment, or reply.
        </p>
      )}

      <div style={{ marginTop: 12, fontSize: 13, fontWeight: 700, color: '#5b6a72' }}>
        {totalCount} {totalCount === 1 ? 'Comment' : 'Comments'}
      </div>

      {loading ? (
        <p className="cr-muted">Loading discussion...</p>
      ) : comments.length === 0 ? (
        <p className="cr-muted">No comments yet. Be the first to reply!</p>
      ) : (
        comments.map((comment) => (
          <CommentItem
            key={comment._id}
            comment={comment}
            currentUserId={currentUserId}
            isModerator={isModerator}
            onReply={handleReply}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onModerateRemove={onModerateRemove}
          />
        ))
      )}
    </div>
  );
}
