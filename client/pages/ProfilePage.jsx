import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import * as chatService from '../services/chatService';
import * as userService from '../services/userService';
import '../styles/Profile.css';

const ProfilePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, updateUser } = useAuth();
  const [profile, setProfile] = useState(id ? null : user);
  const [isOwner, setIsOwner] = useState(!id);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startingChat, setStartingChat] = useState(false);
  const [chatError, setChatError] = useState('');

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError('');

    const fetchProfile = async () => {
      try {
        const data = id
          ? await userService.getUserById(id)
          : await userService.getProfile();

        if (isMounted) {
          setProfile(data.user);
          const ownerFlag = Boolean(
            !id ||
              data.isOwner ||
              (user && data.user && user._id === data.user._id)
          );
          setIsOwner(ownerFlag);

          if (!id && data.user) {
            updateUser(data.user);
          }
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Failed to load profile');
          setProfile(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchProfile();

    return () => {
      isMounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner" aria-label="Loading profile" />
        <p>Loading profile...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <main className="profile-page">
        <div className="profile-error-card">
          <div className="alert alert-error">{error || 'User not found'}</div>
          <Link to="/search" className="btn-back-link">
            &larr; Back to Search
          </Link>
        </div>
      </main>
    );
  }

  const formattedDate = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'N/A';

  const handleMessageUser = async () => {
    if (!profile?._id || startingChat) return;
    setStartingChat(true);
    setChatError('');
    try {
      const { conversation } = await chatService.startConversation(profile._id);
      navigate(`/chat?conversation=${encodeURIComponent(conversation._id)}`);
    } catch (err) {
      setChatError(err.message || 'Failed to start conversation');
    } finally {
      setStartingChat(false);
    }
  };

  return (
    <main className="profile-page">
      {id && (
        <div className="profile-breadcrumb">
          <Link to="/search" className="btn-back-link">
            &larr; Back to Search
          </Link>
        </div>
      )}

      {chatError && (
        <div className="alert alert-error" role="alert">
          {chatError}
        </div>
      )}

      <section className="profile-card">
        <div className="profile-banner" />

        <div className="profile-header">
          <div className="profile-avatar-wrapper">
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt={`${profile.username} avatar`}
                className="profile-avatar"
              />
            ) : (
              <div className="profile-avatar-fallback">
                {profile.username?.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <div className="profile-header-actions">
            {isOwner ? (
              <Link to="/profile/edit" className="btn-edit-profile">
                Edit Profile
              </Link>
            ) : (
              isAuthenticated && (
                <button
                  type="button"
                  onClick={handleMessageUser}
                  className="btn-edit-profile"
                  disabled={startingChat}
                >
                  {startingChat ? 'Opening Chat...' : 'Message'}
                </button>
              )
            )}
          </div>
        </div>

        <div className="profile-identity">
          <div className="profile-title-row">
            <h1>u/{profile.username}</h1>
            <span className={`role-badge role-${profile.role || 'user'}`}>
              {profile.role || 'user'}
            </span>
          </div>
          {isOwner && profile.email && (
            <p className="profile-email">{profile.email}</p>
          )}
        </div>

        <div className="profile-details">
          <div className="profile-detail-block">
            <h2>Bio</h2>
            <p className="profile-bio">
              {profile.bio ? profile.bio : 'No bio added yet.'}
            </p>
          </div>

          <div className="profile-meta-grid">
            <div className="meta-item">
              <span className="meta-label">Account Role</span>
              <span className="meta-value">{profile.role}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Cake Day (Joined)</span>
              <span className="meta-value">{formattedDate}</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default ProfilePage;
