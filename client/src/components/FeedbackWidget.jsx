import { useState } from 'react';
import { submitIssueFeedback } from '../services/api';

const CATEGORIES = ['bug', 'feature', 'question'];

export default function FeedbackWidget({ issueId, currentFeedback, onFeedbackUpdated }) {
  const [feedback, setFeedback] = useState(currentFeedback || null);
  const [selectedCategory, setSelectedCategory] = useState(
    currentFeedback?.correctedCategory || 'bug'
  );
  const [showCategorySelector, setShowCategorySelector] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [error, setError] = useState(null);

  const handleFeedback = async (isCorrect, category = null) => {
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        isCorrect,
        ...(isCorrect === false && { correctedCategory: category || selectedCategory }),
      };
      const res = await submitIssueFeedback(issueId, payload);
      setFeedback(res.data.data.userFeedback);
      setShowCategorySelector(false);
      setStatusMessage(
        isCorrect
          ? 'Thank you! Confirmed as correct prediction.'
          : `Feedback saved: Corrected to "${category || selectedCategory}".`
      );
      if (onFeedbackUpdated) {
        onFeedbackUpdated(res.data.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="card"
      style={{
        marginTop: '1rem',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '1.25rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: '0.2rem' }}>
            Was this prediction accurate?
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted, #94a3b8)' }}>
            Help improve future models by verifying the classification result.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            className={`btn btn--sm ${feedback?.isCorrect === true ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => handleFeedback(true)}
            disabled={submitting}
            title="Mark prediction as correct"
          >
            ✓ Correct
          </button>
          <button
            className={`btn btn--sm ${feedback?.isCorrect === false ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => {
              setShowCategorySelector(true);
            }}
            disabled={submitting}
            title="Mark prediction as wrong"
          >
            ✗ Wrong
          </button>
        </div>
      </div>

      {showCategorySelector && (
        <div
          style={{
            marginTop: '1rem',
            paddingTop: '1rem',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.85rem' }}>Select correct category:</span>
          <select
            className="form-control"
            style={{ width: 'auto', padding: '0.25rem 0.75rem', height: '36px' }}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </option>
            ))}
          </select>
          <button
            className="btn btn--sm btn--primary"
            onClick={() => handleFeedback(false, selectedCategory)}
            disabled={submitting}
          >
            {submitting ? 'Saving…' : 'Submit Correction'}
          </button>
          <button
            className="btn btn--sm btn--ghost"
            onClick={() => setShowCategorySelector(false)}
            disabled={submitting}
          >
            Cancel
          </button>
        </div>
      )}

      {statusMessage && (
        <div
          style={{
            marginTop: '0.75rem',
            fontSize: '0.85rem',
            color: '#10b981',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          <span>✓</span> {statusMessage}
        </div>
      )}

      {error && (
        <div
          style={{
            marginTop: '0.75rem',
            fontSize: '0.85rem',
            color: '#ef4444',
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
