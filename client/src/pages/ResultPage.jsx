import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getIssueById } from '../services/api';
import CategoryBadge from '../components/CategoryBadge';
import PriorityBadge from '../components/PriorityBadge';
import FeedbackWidget from '../components/FeedbackWidget';
import ScoreBar from '../components/ScoreBar';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorAlert from '../components/ErrorAlert';
import { formatDate, categoryLabel } from '../utils/format';
import './ResultPage.css';

export default function ResultPage() {
  const { id } = useParams();
  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await getIssueById(id);
        if (!cancelled) setIssue(res.data.data);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (loading) return <LoadingSpinner fullPage text="Loading result…" />;
  if (error)   return <div style={{ maxWidth: 640, margin: '0 auto' }}><ErrorAlert message={error} /><Link to="/classify" className="btn btn--secondary" style={{ marginTop: '1rem', display: 'inline-flex' }}>← Classify another</Link></div>;
  if (!issue)  return null;

  const scores = issue.classScores
    ? (issue.classScores instanceof Map ? Object.fromEntries(issue.classScores) : issue.classScores)
    : null;

  const topScore = scores ? scores[issue.predictedCategory] : null;

  return (
    <div className="result-page">
      <div className="result-page__nav">
        <Link to="/classify" className="btn btn--ghost btn--sm">← Classify another</Link>
        <Link to="/history"  className="btn btn--ghost btn--sm">View history →</Link>
      </div>

      {/* Result hero */}
      <div className={`card result-hero result-hero--${issue.predictedCategory}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '0.5rem' }}>
          <div className="result-hero__label">Predicted Category & Priority</div>
          <PriorityBadge priority={issue.predictedPriority} size="md" />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <CategoryBadge category={issue.predictedCategory} size="lg" />
        </div>
        <div className="result-hero__title">{issue.title}</div>
        {topScore != null && (
          <div className="result-hero__confidence">
            Model confidence: <strong>{(topScore * 100).toFixed(1)}%</strong>
            {topScore < 0.5 && (
              <span className="result-hero__low-conf"> (low confidence — review manually)</span>
            )}
          </div>
        )}
      </div>

      {/* User Feedback Widget */}
      <FeedbackWidget
        issueId={id}
        currentFeedback={issue.userFeedback}
        onFeedbackUpdated={(updatedIssue) => setIssue(updatedIssue)}
      />

      {/* Scores */}
      {scores && (
        <div className="card">
          <div className="section-title" style={{ marginBottom: '1rem' }}>Class Probability Scores</div>
          {Object.entries(scores)
            .sort((a, b) => b[1] - a[1])
            .map(([cls, val]) => (
              <ScoreBar key={cls} label={categoryLabel(cls)} value={val} category={cls} />
            ))}
        </div>
      )}

      {/* Details */}
      <div className="card">
        <div className="section-title" style={{ marginBottom: '1rem' }}>Issue Details</div>
        <dl className="detail-grid">
          <dt>Title</dt>
          <dd>{issue.title}</dd>
          {issue.description && <><dt>Description</dt><dd className="detail-description">{issue.description}</dd></>}
          <dt>Predicted Priority</dt>
          <dd>
            <PriorityBadge priority={issue.predictedPriority} size="sm" />
            {issue.priorityReason && (
              <span style={{ marginLeft: '0.5rem', fontSize: '0.85rem', color: '#94a3b8' }}>
                ({issue.priorityReason})
              </span>
            )}
          </dd>
          {issue.repositoryName && <><dt>Repository</dt><dd><code>{issue.repositoryName}</code></dd></>}
          {issue.githubIssueUrl && <><dt>GitHub URL</dt><dd><a href={issue.githubIssueUrl} target="_blank" rel="noopener noreferrer">{issue.githubIssueUrl}</a></dd></>}
          {issue.githubLabels && issue.githubLabels.length > 0 && (
            <>
              <dt>GitHub Labels</dt>
              <dd>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {issue.githubLabels.map((lbl, idx) => (
                    <span key={idx} style={{ padding: '0.15rem 0.5rem', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.08)', fontSize: '0.75rem' }}>
                      {lbl}
                    </span>
                  ))}
                </div>
              </dd>
            </>
          )}
          <dt>Model Version</dt>
          <dd><code>{issue.modelVersion}</code></dd>
          <dt>Classified At</dt>
          <dd>{formatDate(issue.createdAt)}</dd>
          {issue.confirmedCategory && (
            <>
              <dt>Confirmed Category</dt>
              <dd><CategoryBadge category={issue.confirmedCategory} size="sm" /></dd>
            </>
          )}
        </dl>
      </div>
    </div>
  );
}
