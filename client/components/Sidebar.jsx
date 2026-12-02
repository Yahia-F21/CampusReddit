export default function Sidebar({
  communities,
  selectedId,
  onSelect,
  onCreate,
  isAuthenticated,
}) {
  const renderLinks = (rows) =>
    rows.map((c) => (
      <button
        key={c._id}
        type="button"
        className={`cr-community-link ${selectedId === c._id ? 'active' : ''}`}
        onClick={() => onSelect(c._id)}
      >
        <span className="cr-avatar">r/</span>
        <span>r/{c.name}</span>
      </button>
    ));

  const joined = communities.filter((c) => c.isMember);

  return (
    <aside className="cr-sidebar">
      <button type="button" className="cr-create-btn" onClick={onCreate}>
        {isAuthenticated ? '+ Create a community' : 'Log in to create'}
      </button>
      <h3>YOUR COMMUNITIES</h3>
      {joined.length ? (
        renderLinks(joined)
      ) : (
        <p className="cr-muted">No joined communities.</p>
      )}
      <h3>EXPLORE</h3>
      {communities.length ? (
        renderLinks(communities)
      ) : (
        <p className="cr-muted">No communities yet.</p>
      )}
    </aside>
  );
}
