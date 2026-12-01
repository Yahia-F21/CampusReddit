export default function Sidebar({ communities, selected, onSelect, onCreate, loggedIn }) {
  const renderLinks = (rows) =>
    rows.map((c) => (
      <button
        key={c._id}
        type="button"
        className={`community-link ${selected === c._id ? 'active' : ''}`}
        onClick={() => onSelect(c._id)}
      >
        <span className="avatar">r/</span>
        <span>r/{c.name}</span>
      </button>
    ));

  const joined = communities.filter((c) => c.isMember);

  return (
    <aside className="sidebar">
      <button type="button" className="create-btn" onClick={onCreate} disabled={!loggedIn}>
        + Create a community
      </button>
      <h3>YOUR COMMUNITIES</h3>
      {joined.length ? renderLinks(joined) : <p className="muted">No joined communities.</p>}
      <h3>EXPLORE</h3>
      {renderLinks(communities)}
    </aside>
  );
}
