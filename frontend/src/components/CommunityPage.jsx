import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
function Comments({ post, token, moderator, onRemove, revision }) {
    const [open, setOpen] = useState(false), [rows, setRows] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(false);
    useEffect(() => { if (!open)
        return; const ctrl = new AbortController(); setBusy(true); setError(''); api.comments(post._id, token, ctrl.signal).then(setRows).catch(e => { if (e.name !== 'AbortError')
        setError(e.message); }).finally(() => { if (!ctrl.signal.aborted)
        setBusy(false); }); return () => ctrl.abort(); }, [open, post._id, token, revision]);
    const thread = (parent = null, depth = 0) => depth > 30 ? null : rows.filter(c => (c.parentCommentId || null) === parent).map(c => <div className="comment" key={c._id}><p className="muted">{c.removedAt ? 'Moderated comment' : `Student · ${String(c.authorId).slice(-4)}`}</p><p>{c.content}</p>{moderator && !c.removedAt && <button className="danger small" onClick={() => onRemove('comment', c._id)}>Remove comment</button>}{thread(c._id, depth + 1)}</div>);
    return <div><button className="secondary small" onClick={() => setOpen(v => !v)}>{open ? 'Hide comments' : 'View comments'}</button>{open && <div className="comments">{busy ? <p>Loading comments…</p> : error ? <p className="error">{error}</p> : rows.length ? thread() : <p className="muted">No comments yet.</p>}</div>}</div>;
}
export default function CommunityPage({ community, token, onMembership, onModerate, revision }) {
    const [sort, setSort] = useState('new'), [page, setPage] = useState(1), [result, setResult] = useState({ items: [], totalPages: 0 }), [loading, setLoading] = useState(true), [error, setError] = useState(''), [working, setWorking] = useState(false);
    useEffect(() => { const ctrl = new AbortController(); setLoading(true); setError(''); api.posts(community._id, sort, page, token, ctrl.signal).then(data => { if (!ctrl.signal.aborted) {
        setResult(data);
        if (page > 1 && page > Math.max(1, data.totalPages))
            setPage(Math.max(1, data.totalPages));
    } }).catch(e => { if (e.name !== 'AbortError')
        setError(e.message); }).finally(() => { if (!ctrl.signal.aborted)
        setLoading(false); }); return () => ctrl.abort(); }, [community._id, sort, page, token, revision]);
    async function action(fn) { if (working)
        return; setWorking(true); setError(''); try {
        await fn();
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setWorking(false);
    } }
    function remove(type, id) { if (working || !window.confirm(`Remove this ${type} from the community?`))
        return; action(() => onModerate(type, id)); }
    return <><section className="panel hero"><div className="banner"/><div className="hero-body"><div className="hero-title"><span className="avatar large">r/</span><div><h1>r/{community.name}</h1><p className="muted">{community.memberCount} {community.memberCount === 1 ? 'member' : 'members'} {community.isModerator ? ' · You are the moderator' : ''}</p></div><button className={community.isMember ? 'secondary' : 'primary'} disabled={!token || working} onClick={() => action(() => onMembership(community.isMember))}>{community.isMember ? 'Leave' : 'Join'}</button></div><p>{community.description}</p>{!token && <p className="muted">Select a demo account to join or create a community.</p>}</div></section><div className="section-head"><h2>Community posts</h2><label className="sort">Sort <select value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}><option value="new">New</option><option value="top">Top</option></select></label></div>{error && <p className="error" role="alert">{error}</p>}{loading ? <p>Loading posts…</p> : result.items.length ? result.items.map(p => <article className="panel post" key={p._id}><p className="muted">r/{community.name} · Student {String(p.authorId).slice(-4)} · {new Date(p.createdAt).toLocaleDateString()}</p><h2>{p.title}</h2><p>{p.content}</p><div className="post-actions"><span className="score">↑ {p.score} ↓</span>{community.isModerator && <button className="danger small" disabled={working} onClick={() => remove('post', p._id)}>Remove post</button>}</div><Comments post={p} token={token} moderator={community.isModerator} onRemove={remove} revision={revision}/></article>) : <section className="panel post"><h2>No posts yet</h2><p className="muted">Posts from Member 3 will appear here.</p></section>}<div className="pagination"><button className="secondary" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page} of {Math.max(1, result.totalPages)}</span><button className="secondary" disabled={page >= result.totalPages || loading} onClick={() => setPage(p => p + 1)}>Next</button></div></>;
}
