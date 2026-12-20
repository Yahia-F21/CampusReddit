import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PostCard from '../components/PostCard';
import { useAuth } from '../contexts/AuthContext';
import * as communityService from '../services/communityService';
import * as postService from '../services/postService';
import '../styles/Communities.css';

export default function PostDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError('');

    postService
      .getPost(id, ctrl.signal)
      .then((data) => {
        if (ctrl.signal.aborted) return;
        setPost(data.post);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Post not found');
          setPost(null);
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [id, revision]);

  const communityObj =
    post && typeof post.communityId === 'object' && post.communityId
      ? post.communityId
      : null;
  const communityId = communityObj ? communityObj._id : post?.communityId;
  const communityName = communityObj?.name || 'community';
  const isModerator = Boolean(
    user?._id &&
      communityObj?.creatorId &&
      String(communityObj.creatorId) === String(user._id)
  );

  function goBackToCommunity() {
    if (communityId) {
      navigate(`/communities/${communityId}`);
    } else {
      navigate('/');
    }
  }

  async function handleModerate(type, itemId) {
    if (!communityId || !window.confirm(`Remove this ${type} from r/${communityName}?`)) {
      return;
    }
    try {
      await communityService.moderateItem(communityId, type, itemId);
      if (type === 'post') {
        goBackToCommunity();
      } else {
        setRevision((r) => r + 1);
      }
    } catch (err) {
      setError(err.message || `Failed to remove ${type}`);
    }
  }

  return (
    <main className="cr-detail-page">
      <nav className="cr-breadcrumb" aria-label="Breadcrumb">
        <Link to="/" className="cr-author-link">
          &larr; Home Feed
        </Link>
        {communityId && (
          <>
            <span> / </span>
            <Link to={`/communities/${communityId}`} className="cr-author-link">
              r/{communityName}
            </Link>
          </>
        )}
      </nav>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="page-loading">
          <div className="spinner" aria-label="Loading post" />
          <p>Loading post...</p>
        </div>
      ) : post ? (
        <PostCard
          post={post}
          communityName={communityName}
          currentUserId={user?._id || null}
          isModerator={isModerator}
          isDetail
          onScoreChange={(score) => setPost((prev) => (prev ? { ...prev, score } : prev))}
          onUpdated={(updatedPost) => setPost(updatedPost)}
          onDeleted={() => goBackToCommunity()}
          onModerateRemove={handleModerate}
          revision={revision}
        />
      ) : (
        <section className="cr-panel" style={{ padding: 24 }}>
          <h1 style={{ fontSize: 20, marginBottom: 8 }}>Post unavailable</h1>
          <p className="cr-muted" style={{ marginBottom: 16 }}>
            This post may have been deleted by its author or removed by a moderator.
          </p>
          <Link to="/" className="cr-btn-reddit cr-small cr-link-btn">
            Return to Home Feed
          </Link>
        </section>
      )}
    </main>
  );
}
