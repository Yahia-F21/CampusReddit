import React, { useState } from 'react';
export default function CreateCommunity({ onCreate, onClose }) {
    const [name, setName] = useState(''), [description, setDescription] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
    async function submit(e) { e.preventDefault(); setBusy(true); setError(''); try {
        await onCreate({ name, description });
    }
    catch (err) {
        setError(err.message);
    }
    finally {
        setBusy(false);
    } }
    return <section className="panel form"><div className="section-head"><h2>Create a community</h2><button className="secondary" onClick={onClose} disabled={busy}>Cancel</button></div><form onSubmit={submit}><label>Community name <small>3–21 letters, numbers or underscores</small><div className="prefix"><span>r/</span><input value={name} onChange={e => setName(e.target.value)} placeholder="StudyGroups" pattern="[A-Za-z0-9_]{3,21}" required maxLength={21}/></div></label><label>Description<textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What is this community about?" required maxLength={500} rows={4}/><small>{description.length}/500</small></label>{error && <p role="alert" className="error">{error}</p>}<button className="primary" disabled={busy}>{busy ? 'Creating…' : 'Create community'}</button></form></section>;
}
