import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { classifyIssue, fetchGithubIssues } from '../services/api';
import ErrorAlert from '../components/ErrorAlert';
import CategoryBadge from '../components/CategoryBadge';
import PriorityBadge from '../components/PriorityBadge';
import './ClassifyPage.css';

const MAX_TITLE = 500;
const MAX_DESC = 10000;
const MAX_REPO = 200;

export default function ClassifyPage() {
  const navigate = useNavigate();

  // Mode: 'manual' | 'github'
  const [mode, setMode] = useState('manual');

  // Manual Form State
  const [form, setForm] = useState({ title: '', description: '', repositoryName: '', githubIssueUrl: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);

  // GitHub Import State
  const [githubUrl, setGithubUrl] = useState('');
  const [githubLimit, setGithubLimit] = useState(5);
  const [fetchingGithub, setFetchingGithub] = useState(false);
  const [githubResults, setGithubResults] = useState([]);
  const [githubSuccessMsg, setGithubSuccessMsg] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: null }));
  };

  const validateManual = () => {
    const errs = {};
    if (!form.title.trim()) errs.title = 'Title is required.';
    else if (form.title.length > MAX_TITLE) errs.title = `Title must be ${MAX_TITLE} characters or fewer.`;
    if (form.description.length > MAX_DESC) errs.description = `Description must be ${MAX_DESC} characters or fewer.`;
    return errs;
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const errs = validateManual();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    setApiError(null);

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        ...(form.repositoryName.trim() && { repositoryName: form.repositoryName.trim() }),
        ...(form.githubIssueUrl.trim() && { githubIssueUrl: form.githubIssueUrl.trim() }),
      };
      const res = await classifyIssue(payload);
      const id = res.data.data.id || res.data.data._id;
      navigate(`/result/${id}`);
    } catch (err) {
      setApiError(err.message || 'Classification failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGithubFetch = async (e) => {
    e.preventDefault();
    if (!githubUrl.trim()) {
      setApiError('Please enter a GitHub repository URL or "owner/repo"');
      return;
    }

    setFetchingGithub(true);
    setApiError(null);
    setGithubSuccessMsg(null);
    setGithubResults([]);

    try {
      const res = await fetchGithubIssues({
        repoUrl: githubUrl.trim(),
        limit: Number(githubLimit) || 5,
      });

      const items = res.data.data || [];
      setGithubResults(items);
      setGithubSuccessMsg(
        items.length > 0
          ? `Successfully fetched and classified ${items.length} open issues from GitHub!`
          : 'No open issues found in this repository.'
      );
    } catch (err) {
      setApiError(err.message || 'Failed to fetch issues from GitHub.');
    } finally {
      setFetchingGithub(false);
    }
  };

  const titleLen = form.title.length;
  const descLen = form.description.length;

  return (
    <div className="classify-page">
      <div className="classify-page__header">
        <h1 className="page-title">Classify Issue</h1>
        <p className="page-subtitle">Classify issues using AI embeddings & automated priority prediction.</p>
      </div>

      {/* Tab Switcher */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
        <button
          type="button"
          className={`btn ${mode === 'manual' ? 'btn--primary' : 'btn--secondary'}`}
          onClick={() => { setMode('manual'); setApiError(null); }}
        >
          ✏️ Manual Entry
        </button>
        <button
          type="button"
          className={`btn ${mode === 'github' ? 'btn--primary' : 'btn--secondary'}`}
          onClick={() => { setMode('github'); setApiError(null); }}
        >
          🐙 Import from GitHub Repo
        </button>
      </div>

      <ErrorAlert message={apiError} />

      {/* Manual Classification Form */}
      {mode === 'manual' && (
        <div className="card classify-card">
          <form onSubmit={handleManualSubmit} noValidate>
            {/* Title */}
            <div className="form-group">
              <label className="form-label" htmlFor="title">
                Issue Title <span className="required">*</span>
              </label>
              <input
                id="title"
                name="title"
                type="text"
                className={`form-control ${errors.title ? 'error' : ''}`}
                placeholder="e.g. Login button not responding after update"
                value={form.title}
                onChange={handleChange}
                maxLength={MAX_TITLE}
                aria-describedby={errors.title ? 'title-error' : undefined}
                aria-required="true"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                {errors.title ? <span id="title-error" className="form-error">{errors.title}</span> : <span />}
                <span className={`char-count ${titleLen > MAX_TITLE * 0.9 ? (titleLen >= MAX_TITLE ? 'at-limit' : 'near-limit') : ''}`}>
                  {titleLen}/{MAX_TITLE}
                </span>
              </div>
            </div>

            {/* Description */}
            <div className="form-group">
              <label className="form-label" htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                rows={5}
                className={`form-control ${errors.description ? 'error' : ''}`}
                placeholder="Paste the issue body or describe reproduction steps..."
                value={form.description}
                onChange={handleChange}
                maxLength={MAX_DESC}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <span className={`char-count ${descLen > MAX_DESC * 0.9 ? (descLen >= MAX_DESC ? 'at-limit' : 'near-limit') : ''}`}>
                  {descLen}/{MAX_DESC}
                </span>
              </div>
            </div>

            {/* Optional Fields */}
            <div className="form-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="repositoryName">Repository (optional)</label>
                <input
                  id="repositoryName"
                  name="repositoryName"
                  type="text"
                  className="form-control"
                  placeholder="e.g. facebook/react"
                  value={form.repositoryName}
                  onChange={handleChange}
                  maxLength={MAX_REPO}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="githubIssueUrl">GitHub Issue URL (optional)</label>
                <input
                  id="githubIssueUrl"
                  name="githubIssueUrl"
                  type="url"
                  className="form-control"
                  placeholder="https://github.com/..."
                  value={form.githubIssueUrl}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn--primary" disabled={submitting}>
                {submitting ? 'Classifying…' : 'Classify Issue'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* GitHub Repository Import */}
      {mode === 'github' && (
        <div>
          <div className="card classify-card" style={{ marginBottom: '1.5rem' }}>
            <form onSubmit={handleGithubFetch}>
              <div className="form-group">
                <label className="form-label" htmlFor="githubUrl">
                  GitHub Repository URL <span className="required">*</span>
                </label>
                <input
                  id="githubUrl"
                  type="text"
                  className="form-control"
                  placeholder="e.g. https://github.com/facebook/react or owner/repo"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                />
                <span className="form-hint" style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.25rem', display: 'block' }}>
                  Supports full URL or standard <code>owner/repo</code> shorthand. Automatically excludes Pull Requests.
                </span>
              </div>

              <div className="form-group" style={{ maxWidth: '200px' }}>
                <label className="form-label" htmlFor="githubLimit">
                  Number of Issues to Fetch
                </label>
                <select
                  id="githubLimit"
                  className="form-control"
                  value={githubLimit}
                  onChange={(e) => setGithubLimit(e.target.value)}
                >
                  <option value={3}>3 issues</option>
                  <option value={5}>5 issues</option>
                  <option value={10}>10 issues</option>
                  <option value={20}>20 issues</option>
                </select>
              </div>

              <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn--primary" disabled={fetchingGithub}>
                  {fetchingGithub ? 'Fetching & Classifying…' : 'Fetch & Classify Issues'}
                </button>
              </div>
            </form>
          </div>

          {githubSuccessMsg && (
            <div
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                color: '#10b981',
                borderRadius: '8px',
                marginBottom: '1rem',
                border: '1px solid rgba(16, 185, 129, 0.3)',
              }}
            >
              ✓ {githubSuccessMsg}
            </div>
          )}

          {githubResults.length > 0 && (
            <div className="card">
              <div className="section-title" style={{ marginBottom: '1rem' }}>
                Classified Issues from Repository ({githubResults.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {githubResults.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      padding: '1rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ flex: '1 1 300px' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: '0.35rem' }}>
                        {item.githubIssueNumber && (
                          <span style={{ color: '#94a3b8', marginRight: '0.4rem' }}>
                            #{item.githubIssueNumber}
                          </span>
                        )}
                        {item.title}
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <CategoryBadge category={item.predictedCategory} size="sm" />
                        <PriorityBadge priority={item.predictedPriority} size="sm" />
                        {item.githubIssueUrl && (
                          <a
                            href={item.githubIssueUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: '0.8rem', color: '#60a5fa' }}
                          >
                            View on GitHub ↗
                          </a>
                        )}
                      </div>
                    </div>

                    <Link to={`/result/${item.id}`} className="btn btn--secondary btn--sm">
                      View Details →
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
