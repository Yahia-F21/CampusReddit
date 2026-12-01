import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import CommentForm from './CommentForm.jsx';
import CommentItem from './CommentItem.jsx';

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
 * Full post discussion container (Member 4).
 */
export default function CommentSection({ postId, auth, currentUserId }) {
  const [comments, setComments] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .getComments(postId)
      .then((data) => {
        if (!active) return;
        setComments(data.comments || []);
        setTotalCount(data.totalCount || 0);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [postId]);

  async function handleCreateTopLevel(content) {
    const { comment } = await api.createComment(postId, { content, parentCommentId: null }, auth);
    setComments((prev) => [...prev, comment]);
    setTotalCount((prev) => prev + 1);
  }

  async function handleReply(parentCommentId, content) {
    const { comment } = await api.createComment(postId, { content, parentCommentId }, auth);
    setComments((prev) => insertReplyIntoTree(prev, parentCommentId, comment));
    setTotalCount((prev) => prev + 1);
  }

  async function handleEdit(commentId, content) {
    const { comment } = await api.updateComment(commentId, content, auth);
    setComments((prev) => updateCommentInTree(prev, comment));
  }

  async function handleDelete(commentId) {
    setError('');
    try {
      const res = await api.deleteComment(commentId, auth);
      setComments((prev) => removeCommentFromTree(prev, commentId));
      setTotalCount((prev) => Math.max(0, prev - (res.deletedCount || 1)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="comments-card">
      <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>
        Comments ({totalCount})
      </h3>

      {error && <div className="error-banner">{error}</div>}

      {currentUserId ? (
        <CommentForm
          placeholder="Add a comment to the discussion..."
          submitLabel="Comment"
          onSubmit={handleCreateTopLevel}
        />
      ) : (
        <p style={{ color: '#787c7e' }}>Log in to join the discussion.</p>
      )}

      <hr style={{ border: 0, borderTop: '1px solid #edeff1', margin: '18px 0 8px' }} />

      {loading ? (
        <p style={{ color: '#787c7e' }}>Loading discussion...</p>
      ) : comments.length === 0 ? (
        <p style={{ color: '#787c7e' }}>No comments yet. Be the first to reply!</p>
      ) : (
        comments.map((comment) => (
          <CommentItem
            key={comment._id}
            comment={comment}
            currentUserId={currentUserId}
            onReply={handleReply}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        ))
      )}
    </section>
  );
}
