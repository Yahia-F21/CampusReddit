import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import * as discussionService from '../services/discussionService';

function ArrowIcon({ direction }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {direction === 'up' ? (
        <path d="M12 4l-8 8h5v8h6v-8h5z" />
      ) : (
        <path d="M12 20l8-8h-5V4H9v8H4z" />
      )}
    </svg>
  );
}

/**
 * Reusable Reddit-style Upvote/Downvote widget (Member 4).
 * Supports toggling off (+1 -> 0, -1 -> 0) and switching (+1 <-> -1).
 */
export default function VoteControls({
  postId,
  initialScore = 0,
  orientation = 'vertical',
  onScoreChange,
}) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [score, setScore] = useState(initialScore);
  const [userVote, setUserVote] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setScore(initialScore);
  }, [initialScore, postId]);

  useEffect(() => {
    let active = true;
    if (!postId || !isAuthenticated) {
      setUserVote(0);
      return undefined;
    }

    discussionService
      .getMyVote(postId)
      .then((data) => {
        if (active) setUserVote(data.userVote);
      })
      .catch(() => {
        if (active) setUserVote(0);
      });

    return () => {
      active = false;
    };
  }, [postId, isAuthenticated, user?._id]);

  async function handleVote(clickedValue) {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (submitting) return;
    const desiredValue = userVote === clickedValue ? 0 : clickedValue;

    setSubmitting(true);
    setError('');
    try {
      const data = await discussionService.castVote(postId, desiredValue);
      setScore(data.score);
      setUserVote(data.userVote);
      if (onScoreChange) {
        onScoreChange(data.score);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const scoreClass =
    userVote === 1 ? 'up-active' : userVote === -1 ? 'down-active' : '';

  return (
    <div
      className={orientation === 'vertical' ? 'vote-col' : 'vote-pill'}
      title={error || (isAuthenticated ? '' : 'Log in to vote')}
    >
      <button
        type="button"
        aria-label="Upvote"
        disabled={submitting}
        className={`vote-btn ${userVote === 1 ? 'up-active' : ''}`}
        onClick={() => handleVote(1)}
      >
        <ArrowIcon direction="up" />
      </button>

      <span className={`vote-score ${scoreClass}`}>{score}</span>

      <button
        type="button"
        aria-label="Downvote"
        disabled={submitting}
        className={`vote-btn ${userVote === -1 ? 'down-active' : ''}`}
        onClick={() => handleVote(-1)}
      >
        <ArrowIcon direction="down" />
      </button>
    </div>
  );
}
