import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as searchService from '../services/searchService';
import '../styles/Search.css';

const PAGE_LIMIT = 10;

const SearchPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').trim();
  const rawType = searchParams.get('type') || 'all';
  const activeType = ['all', 'communities', 'users'].includes(rawType)
    ? rawType
    : 'all';
  const currentPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [inlineInput, setInlineInput] = useState(query);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setInlineInput(query);
  }, [query]);

  useEffect(() => {
    if (!query) {
      setResults(null);
      setError('');
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setError('');

    searchService
      .search({ q: query, type: activeType, page: currentPage, limit: PAGE_LIMIT })
      .then((data) => {
        if (isMounted) {
          setResults(data);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message || 'Failed to execute search');
          setResults(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [query, activeType, currentPage]);

  const updateParams = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    setSearchParams(next);
  };

  const handleInlineSubmit = (e) => {
    e.preventDefault();
    updateParams({ q: inlineInput.trim(), page: 1 });
  };

  const handleTabChange = (nextType) => {
    updateParams({ type: nextType, page: 1 });
  };

  const handlePageChange = (nextPage) => {
    updateParams({ page: nextPage });
  };

  const communities = results?.communities || { items: [], total: 0, totalPages: 0 };
  const users = results?.users || { items: [], total: 0, totalPages: 0 };
  const totalCombined = communities.total + users.total;

  const maxTotalPages =
    activeType === 'communities'
      ? communities.totalPages
      : activeType === 'users'
        ? users.totalPages
        : Math.max(communities.totalPages, users.totalPages);

  return (
    <main className="search-page">
      <section className="search-header-card">
        <form className="search-inline-form" onSubmit={handleInlineSubmit}>
          <input
            type="search"
            value={inlineInput}
            onChange={(e) => setInlineInput(e.target.value)}
            placeholder="Search communities (e.g. webdev) or users (e.g. ahmed)..."
            aria-label="Search query"
          />
          <button type="submit" className="btn-search-submit">
            Search
          </button>
        </form>

        <div className="search-tabs" role="tablist" aria-label="Search categories">
          <button
            type="button"
            role="tab"
            aria-selected={activeType === 'all'}
            className={activeType === 'all' ? 'search-tab active' : 'search-tab'}
            onClick={() => handleTabChange('all')}
          >
            All {query && results ? `(${totalCombined})` : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeType === 'communities'}
            className={
              activeType === 'communities' ? 'search-tab active' : 'search-tab'
            }
            onClick={() => handleTabChange('communities')}
          >
            Communities {query && results ? `(${communities.total})` : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeType === 'users'}
            className={activeType === 'users' ? 'search-tab active' : 'search-tab'}
            onClick={() => handleTabChange('users')}
          >
            People {query && results ? `(${users.total})` : ''}
          </button>
        </div>
      </section>

      {!query && (
        <section className="search-empty-card">
          <h2>Search Reddit Clone</h2>
          <p>
            Enter a keyword above to find communities by name/description or students
            by username/bio.
          </p>
        </section>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading && (
        <div className="page-loading">
          <div className="spinner" aria-label="Searching" />
          <p>Searching for &ldquo;{query}&rdquo;...</p>
        </div>
      )}

      {!loading && query && results && (
        <>
          <p className="search-summary">
            Showing results for <strong>&ldquo;{results.query}&rdquo;</strong>
          </p>

          {(activeType === 'all' || activeType === 'communities') && (
            <section className="search-section">
              <div className="search-section-header">
                <h2>Communities</h2>
                <span>{communities.total} found</span>
              </div>

              {communities.items.length === 0 ? (
                <div className="search-none-card">
                  No communities matched &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="search-list">
                  {communities.items.map((community) => (
                    <Link
                      key={community._id}
                      to={`/communities/${community._id}`}
                      className="search-result-card search-result-link"
                    >
                      <div className="result-icon-wrapper">
                        {community.icon ? (
                          <img
                            src={community.icon}
                            alt={`r/${community.name}`}
                            className="result-avatar"
                          />
                        ) : (
                          <div className="result-avatar-fallback community-fallback">
                            r/
                          </div>
                        )}
                      </div>
                      <div className="result-body">
                        <div className="result-title-row">
                          <span className="result-name">r/{community.name}</span>
                          {community.title && (
                            <span className="result-subtitle">
                              {community.title}
                            </span>
                          )}
                          <span className="result-meta-pill">
                            {community.membersCount ?? community.memberCount ?? 0} members
                          </span>
                        </div>
                        <p className="result-description">
                          {community.description || 'No description provided.'}
                        </p>
                      </div>
                      <span className="result-view-cta">View Community &rarr;</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {(activeType === 'all' || activeType === 'users') && (
            <section className="search-section">
              <div className="search-section-header">
                <h2>People</h2>
                <span>{users.total} found</span>
              </div>

              {users.items.length === 0 ? (
                <div className="search-none-card">
                  No users matched &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="search-list">
                  {users.items.map((person) => (
                    <Link
                      key={person._id}
                      to={`/users/${person._id}`}
                      className="search-result-card search-result-link"
                    >
                      <div className="result-icon-wrapper">
                        {person.avatar ? (
                          <img
                            src={person.avatar}
                            alt={`u/${person.username}`}
                            className="result-avatar"
                          />
                        ) : (
                          <div className="result-avatar-fallback">
                            {person.username?.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="result-body">
                        <div className="result-title-row">
                          <span className="result-name">u/{person.username}</span>
                          <span className={`role-badge role-${person.role || 'user'}`}>
                            {person.role || 'user'}
                          </span>
                          <span className="result-joined">
                            Joined{' '}
                            {person.createdAt
                              ? new Date(person.createdAt).toLocaleDateString('en-US', {
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : ''}
                          </span>
                        </div>
                        <p className="result-description">
                          {person.bio || 'No bio added yet.'}
                        </p>
                      </div>
                      <span className="result-view-cta">View Profile &rarr;</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {maxTotalPages > 1 && (
            <nav className="search-pagination" aria-label="Search pagination">
              <button
                type="button"
                className="btn-page"
                disabled={currentPage <= 1}
                onClick={() => handlePageChange(currentPage - 1)}
              >
                &larr; Previous
              </button>
              <span className="page-indicator">
                Page {currentPage} of {maxTotalPages}
              </span>
              <button
                type="button"
                className="btn-page"
                disabled={currentPage >= maxTotalPages}
                onClick={() => handlePageChange(currentPage + 1)}
              >
                Next &rarr;
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
};

export default SearchPage;
