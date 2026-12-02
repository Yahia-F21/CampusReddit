import { useState } from 'react';

/**
 * Reusable composer form used for top-level comments, replies, and inline edits.
 */
export default function CommentForm({
  initialValue = '',
  placeholder = 'What are your thoughts?',
  submitLabel = 'Comment',
  onSubmit,
  onCancel,
}) {
  const [content, setContent] = useState(initialValue);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      setError('Comment cannot be empty');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit(trimmed);
      if (!initialValue) {
        setContent('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="comment-form" onSubmit={handleSubmit}>
      {error && <div className="alert alert-error">{error}</div>}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={placeholder}
        maxLength={5000}
      />
      <div className="form-actions">
        {onCancel && (
          <button
            type="button"
            className="cr-btn-ghost"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </button>
        )}
        <button type="submit" className="cr-btn-reddit" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
