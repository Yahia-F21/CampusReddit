import React from 'react';
export default function Sidebar({ communities, selected, onSelect, onCreate, loggedIn }) {
    const links = rows => rows.map(c => <button key={c._id} className={`community-link ${selected === c._id ? 'active' : ''}`} onClick={() => onSelect(c._id)}><span className="avatar">r/</span><span>r/{c.name}</span></button>);
    const joined = communities.filter(c => c.isMember);
    return <aside className="sidebar"><button className="create" onClick={onCreate} disabled={!loggedIn}>＋ Create a community</button><h3>YOUR COMMUNITIES</h3>{joined.length ? links(joined) : <p className="muted">No joined communities.</p>}<h3>EXPLORE</h3>{links(communities)}</aside>;
}
