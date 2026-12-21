import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import '../styles/Navbar.css';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (location.pathname === '/search') {
      const params = new URLSearchParams(location.search);
      setSearchQuery(params.get('q') || '');
    }
  }, [location.pathname, location.search]);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      navigate('/search');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    if (location.pathname === '/search') {
      navigate('/search');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand">
          <span className="brand-icon" aria-hidden="true">
            r/
          </span>
          <span className="brand-text">CampusReddit</span>
        </Link>

        <form className="navbar-search" onSubmit={handleSearch} role="search">
          <svg
            className="search-icon"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Reddit users & communities..."
            aria-label="Search Reddit users and communities"
            className="navbar-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="navbar-search-clear"
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </form>

        <nav className="navbar-links" aria-label="Primary Navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              isActive ? 'nav-link nav-link-active' : 'nav-link'
            }
          >
            Home
          </NavLink>
          <NavLink
            to="/communities"
            className={({ isActive }) =>
              isActive || location.pathname.startsWith('/communities')
                ? 'nav-link nav-link-active'
                : 'nav-link'
            }
          >
            Communities
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink
                to="/chat"
                className={({ isActive }) =>
                  isActive ? 'nav-link nav-link-active' : 'nav-link'
                }
              >
                Chat
              </NavLink>
              <NavLink
                to="/profile"
                end
                className={({ isActive }) =>
                  isActive ? 'nav-link nav-link-active' : 'nav-link'
                }
              >
                <span className="nav-user-pill">
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.username}
                      className="nav-avatar"
                    />
                  ) : (
                    <span className="nav-avatar-fallback">
                      {user?.username?.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="nav-username">u/{user?.username}</span>
                </span>
              </NavLink>

              <NavLink
                to="/profile/edit"
                className={({ isActive }) =>
                  isActive ? 'nav-link nav-link-active' : 'nav-link'
                }
              >
                Edit Profile
              </NavLink>

              <button
                type="button"
                onClick={handleLogout}
                className="btn-nav-logout"
              >
                Log Out
              </button>
            </>
          ) : (
            <>
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  isActive ? 'btn-nav-outline active' : 'btn-nav-outline'
                }
              >
                Log In
              </NavLink>
              <NavLink
                to="/register"
                className={({ isActive }) =>
                  isActive ? 'btn-nav-primary active' : 'btn-nav-primary'
                }
              >
                Sign Up
              </NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
