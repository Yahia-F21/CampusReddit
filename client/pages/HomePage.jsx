import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const HomePage = () => {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState('');

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    if (!trimmed) {
      navigate('/search');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <main className="home-container">
      <section className="home-card">
        <div className="home-badge">Reddit Clone</div>
        <h1>Accounts, Profiles &amp; Search</h1>
        <p className="home-subtitle">
          {isAuthenticated
            ? `Welcome back, u/${user?.username}. Manage your profile or search for communities and students.`
            : 'Create an account, manage your profile, or search for communities and students.'}
        </p>

        <form className="home-search-form" onSubmit={handleQuickSearch}>
          <input
            type="search"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Try searching 'webdev' or 'ahmed'..."
            aria-label="Quick search"
          />
          <button type="submit" className="btn-primary">
            Search
          </button>
        </form>

        <div className="home-actions">
          {isAuthenticated ? (
            <>
              <Link to="/profile" className="btn-primary">
                View Profile
              </Link>
              <Link to="/profile/edit" className="btn-secondary">
                Edit Profile
              </Link>
            </>
          ) : (
            <>
              <Link to="/register" className="btn-primary">
                Create Account
              </Link>
              <Link to="/login" className="btn-secondary">
                Log In
              </Link>
            </>
          )}
        </div>
      </section>
    </main>
  );
};

export default HomePage;
