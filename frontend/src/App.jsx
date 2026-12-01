import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import CreateCommunity from './components/CreateCommunity.jsx';
import CommunityPage from './components/CommunityPage.jsx';
export default function App() {
    const [users, setUsers] = useState([]), [session, setSession] = useState(null), [communities, setCommunities] = useState([]), [selected, setSelected] = useState(null), [creating, setCreating] = useState(false), [error, setError] = useState(''), [revision, setRevision] = useState(0), [switching, setSwitching] = useState(false), [loaded, setLoaded] = useState(false);
    const token = session?.token;
    useEffect(() => { api.users().then(setUsers).catch(e => setError(e.message)); }, []);
    useEffect(() => { const ctrl = new AbortController(); setLoaded(false); api.communities(token, ctrl.signal).then(rows => { if (ctrl.signal.aborted)
        return; setCommunities(rows); setSelected(id => rows.some(c => c._id === id) ? id : rows[0]?._id || null); setLoaded(true); }).catch(e => { if (e.name !== 'AbortError') {
        setError(e.message);
        setLoaded(true);
    } }); return () => ctrl.abort(); }, [token]);
    async function switchUser(id) { setSwitching(true); setError(''); try {
        setSession(id ? await api.login(id) : null);
        setCreating(false);
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setSwitching(false);
    } }
    function update(c) { setCommunities(old => [...old.filter(x => x._id !== c._id), c].sort((a, b) => a.name.localeCompare(b.name))); }
    async function create(body) { const c = await api.create(body, token); update(c); setSelected(c._id); setCreating(false); }
    async function membership(leaving) { const c = await (leaving ? api.leave(selected, token) : api.join(selected, token)); update(c); }
    async function moderate(type, itemId) { await api.moderate(selected, type, itemId, token); setRevision(r => r + 1); }
    const current = communities.find(c => c._id === selected);
    return <><header><a className="brand" href="/" aria-label="CampusReddit home"><span className="logo">r/</span>Campus<span>Reddit</span></a><div className="header-right"><span className="demo-label">MEMBER 2 · DEMO</span><label>Account <select disabled={switching} value={session?.user.id || ''} onChange={e => switchUser(e.target.value)}><option value="">Guest</option>{users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}</select></label></div></header><div className="layout"><Sidebar communities={communities} selected={selected} loggedIn={Boolean(token) && !switching && loaded} onSelect={id => { setSelected(id); setCreating(false); }} onCreate={() => setCreating(true)}/><main><div className="notice">CampusReddit · Student community module. Switch between the two demo accounts to test permissions. Posts and comments are seeded examples.</div>{error && <p className="error" role="alert">{error} <button className="secondary small" onClick={() => location.reload()}>Retry</button></p>}{!loaded || switching ? <p>Loading communities…</p> : creating ? <CreateCommunity key={session?.user.id} onCreate={create} onClose={() => setCreating(false)}/> : current ? <CommunityPage key={`${current._id}:${session?.user.id || 'guest'}`} community={current} token={token} onMembership={membership} onModerate={moderate} revision={revision}/> : <section className="panel post"><h1>Welcome to CampusReddit</h1><p>Select a demo account to create your first community.</p></section>}</main><aside className="about panel"><h3>About this module</h3><p>Communities for course questions, study groups and campus life.</p><hr /><p><strong>Member 2</strong><br />Create · Join · Leave · Read · Moderate</p><p className="muted">Voting, writing posts, authentication and writing comments belong to other team members.</p><a href="http://localhost:5000/api-docs" target="_blank" rel="noreferrer">Open Swagger API docs ↗</a></aside></div></>;
}
