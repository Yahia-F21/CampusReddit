import { useState } from 'react';

export default function CreateCommunity({ onCreate, onClose }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onCreate({ name, description });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel form-panel">
      <div className="section-head">
        <h2>Create a community</h2>
        <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
          Cancel
        </button>
      </div>
      <form onSubmit={handleSubmit}>
        <label className="field-label">
          Community name <small>3–21 letters, numbers or underscores</small>
          <div className="prefix-row">
            <span>r/</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="StudyGroups"
              pattern="[A-Za-z0-9_]{3,21}"
              required
              maxLength={21}
            />
          </div>
        </label>
        <label className="field-label">
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this community about?"
            required
            maxLength={500}
            rows={4}
          />
          <small>{description.length}/500</small>
        </label>
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
        <button type="submit" className="btn-reddit" disabled={busy}>
          {busy ? 'Creating...' : 'Create community'}
        </button>
      </form>
    </section>
  );
}
