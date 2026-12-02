import { useState } from 'react';

export default function CreateCommunity({ onCreate, onClose }) {
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onCreate({ name, title, description });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cr-panel cr-form-panel">
      <div className="cr-section-head">
        <h2>Create a community</h2>
        <button
          type="button"
          className="cr-btn-ghost"
          onClick={onClose}
          disabled={busy}
        >
          Cancel
        </button>
      </div>
      <form onSubmit={handleSubmit}>
        <label className="cr-field-label">
          Community name <small>3–21 letters, numbers or underscores</small>
          <div className="cr-prefix-row">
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

        <label className="cr-field-label">
          Display title <small>Optional (up to 100 characters)</small>
          <input
            className="cr-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Study Groups"
            maxLength={100}
          />
        </label>

        <label className="cr-field-label">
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
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="cr-btn-reddit" disabled={busy}>
          {busy ? 'Creating...' : 'Create community'}
        </button>
      </form>
    </section>
  );
}
