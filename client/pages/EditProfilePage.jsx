import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import * as userService from '../services/userService';
import '../styles/EditProfile.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const EditProfilePage = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: user?.email || '',
    avatar: user?.avatar || '',
    bio: user?.bio || '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({
        email: user.email || '',
        avatar: user.avatar || '',
        bio: user.bio || '',
      });
    }
  }, [user]);

  const validate = () => {
    const nextErrors = {};
    const trimmedEmail = formData.email.trim();
    const trimmedAvatar = formData.avatar.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Email is required';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address';
    }

    if (trimmedAvatar && !isValidHttpUrl(trimmedAvatar)) {
      nextErrors.avatar = 'Avatar must be a valid http:// or https:// URL';
    }

    if (formData.bio.length > 300) {
      nextErrors.bio = 'Bio cannot exceed 300 characters';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (serverError) setServerError('');
    if (successMessage) setSuccessMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError('');
    setSuccessMessage('');

    try {
      const data = await userService.updateProfile({
        email: formData.email.trim(),
        avatar: formData.avatar.trim(),
        bio: formData.bio.trim(),
      });

      updateUser(data.user);
      setSuccessMessage('Profile updated successfully!');
      setTimeout(() => {
        navigate('/profile');
      }, 800);
    } catch (error) {
      setServerError(error.message || 'Failed to update profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="edit-profile-page">
      <section className="edit-profile-card">
        <div className="edit-profile-header">
          <h1>Edit Profile</h1>
          <p>Update your account email, avatar, and bio</p>
        </div>

        <div className="readonly-account-bar">
          <div className="readonly-field">
            <span className="readonly-label">Username (locked)</span>
            <span className="readonly-value">u/{user?.username}</span>
          </div>
          <div className="readonly-field">
            <span className="readonly-label">Role (locked)</span>
            <span className="readonly-value">{user?.role || 'user'}</span>
          </div>
        </div>

        {serverError && (
          <div className="alert alert-error" role="alert">
            {serverError}
          </div>
        )}

        {successMessage && (
          <div className="alert alert-success" role="status">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="edit-profile-form" noValidate>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              className={errors.email ? 'input-error' : ''}
            />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="avatar">Avatar URL</label>
            <input
              id="avatar"
              name="avatar"
              type="url"
              value={formData.avatar}
              onChange={handleChange}
              placeholder="https://example.com/avatar.png"
              className={errors.avatar ? 'input-error' : ''}
            />
            {errors.avatar && (
              <span className="field-error">{errors.avatar}</span>
            )}
            {formData.avatar.trim() && isValidHttpUrl(formData.avatar.trim()) && (
              <div className="avatar-preview">
                <span>Preview:</span>
                <img src={formData.avatar.trim()} alt="Avatar preview" />
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="bio">
              Bio <span className="char-count">({formData.bio.length}/300)</span>
            </label>
            <textarea
              id="bio"
              name="bio"
              rows={4}
              maxLength={300}
              value={formData.bio}
              onChange={handleChange}
              placeholder="Tell the community a little about yourself..."
              className={errors.bio ? 'input-error' : ''}
            />
            {errors.bio && <span className="field-error">{errors.bio}</span>}
          </div>

          <div className="edit-profile-actions">
            <Link to="/profile" className="btn-cancel">
              Cancel
            </Link>
            <button
              type="submit"
              className="btn-save"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};

export default EditProfilePage;
