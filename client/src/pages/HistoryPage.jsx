import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getIssues, deleteIssue } from '../services/api';
import CategoryBadge from '../components/CategoryBadge';
import PriorityBadge from '../components/PriorityBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorAlert from '../components/ErrorAlert';
import { formatDate, truncate } from '../utils/format';
import './HistoryPage.css';

const CATEGORIES = ['', 'bug', 'feature', 'question'];
const PRIORITIES = ['', 'Critical', 'High', 'Medium', 'Low'];
const PAGE_SIZE = 10;

export default function HistoryPage() {
  const [issues, setIssues] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters state
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [deletingId, setDeletingId] = useState(null);

  const navigate = useNavigate();

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: PAGE_SIZE };
      if (search.trim()) params.search = search.trim();
      if (category) params.category = category;
      if (priority) params.priority = priority;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await getIssues(params);
      setIssues(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, category, priority, startDate, endDate]);

  useEffect(() => {
    fetchIssues();
  }, [fetchIssues]);

  const handleResetFilters = () => {
    setSearch('');
    setCategory('');
    setPriority('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this classification record?')) return;
    setDeletingId(id);
    try {
      await deleteIssue(id);
      fetchIssues();
    } catch (err) {
      alert('Delete failed: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const hasActiveFilters = search || category || priority || startDate || endDate;

  return (
    <div className="history-page">
      <div className="dashboard__header">
        <div>
          <h1 className="page-title">Classification History</h1>
          <p className="page-subtitle">{pagination.total} total records</p>
        </div>
        <Link to="/classify" className="btn btn--primary">+ Classify Issue</Link>
      </div>

      {/* Advanced Filters Panel */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', alignItems: 'flex-end' }}>
          {/* Search by title */}
          <div>
            <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '0.3rem' }}>
              Search Title
            </label>
            <input
              type="search"
              className="form-control"
              placeholder="Filter by title keywords…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>

          {/* Category Dropdown */}
          <div>
            <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '0.3rem' }}>
              Category
            </label>
            <select
              className="form-control"
              value={category}
              onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            >
              <option value="">All Categories</option>
              <option value="bug">Bug</option>
              <option value="feature">Feature</option>
              <option value="question">Question</option>
            </select>
          </div>

          {/* Priority Dropdown */}
          <div>
            <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '0.3rem' }}>
              Priority
            </label>
            <select
              className="form-control"
              value={priority}
              onChange={(e) => { setPriority(e.target.value); setPage(1); }}
            >
              <option value="">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          {/* Date range */}
          <div>
            <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '0.3rem' }}>
              From Date
            </label>
            <input
              type="date"
              className="form-control"
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
            />
          </div>

          <div>
            <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '0.3rem' }}>
              To Date
            </label>
            <input
              type="date"
              className="form-control"
              value={endDate}
              onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              className="btn btn--ghost btn--sm"
              onClick={handleResetFilters}
            >
              Reset Filters ↺
            </button>
          </div>
        )}
      </div>

      <ErrorAlert message={error} onRetry={fetchIssues} />

      {loading ? (
        <LoadingSpinner fullPage text="Loading history…" />
      ) : issues.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state__icon">📭</div>
            <div className="empty-state__title">No issues found</div>
            <div className="empty-state__desc">
              {hasActiveFilters ? 'No results match your selected filters.' : 'Classify your first issue to see it here.'}
            </div>
            {hasActiveFilters ? (
              <button className="btn btn--secondary btn--sm" onClick={handleResetFilters} style={{ marginTop: '0.75rem' }}>
                Clear Filters
              </button>
            ) : (
              <Link to="/classify" className="btn btn--primary" style={{ marginTop: '1rem' }}>
                Classify an Issue
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table className="history-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '0.85rem 1rem' }}>Issue Title</th>
                  <th style={{ textAlign: 'left', padding: '0.85rem 1rem' }}>Category</th>
                  <th style={{ textAlign: 'left', padding: '0.85rem 1rem' }}>Priority</th>
                  <th style={{ textAlign: 'left', padding: '0.85rem 1rem' }}>Feedback</th>
                  <th style={{ textAlign: 'left', padding: '0.85rem 1rem' }}>Date</th>
                  <th style={{ textAlign: 'right', padding: '0.85rem 1rem' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {issues.map((item) => (
                  <tr
                    key={item.id}
                    className="history-row"
                    onClick={() => navigate(`/issues/${item.id}`)}
                    style={{ cursor: 'pointer', borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}
                  >
                    <td style={{ padding: '0.85rem 1rem', maxWidth: '300px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--color-text, #f8fafc)', marginBottom: '0.2rem' }}>
                        {item.githubIssueNumber && (
                          <span style={{ color: '#94a3b8', marginRight: '0.35rem' }}>
                            #{item.githubIssueNumber}
                          </span>
                        )}
                        {truncate(item.title, 65)}
                      </div>
                      {item.repositoryName && (
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                          {item.repositoryName}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <CategoryBadge category={item.confirmedCategory || item.predictedCategory} size="sm" />
                    </td>
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <PriorityBadge priority={item.predictedPriority} size="sm" />
                    </td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.8rem' }}>
                      {item.userFeedback?.isCorrect === true && (
                        <span style={{ color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          ✓ Verified
                        </span>
                      )}
                      {item.userFeedback?.isCorrect === false && (
                        <span style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          ✎ Corrected ({item.userFeedback.correctedCategory})
                        </span>
                      )}
                      {!item.userFeedback && (
                        <span style={{ color: '#64748b' }}>Pending</span>
                      )}
                    </td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.8rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                      {formatDate(item.createdAt)}
                    </td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        className="btn btn--ghost btn--sm"
                        style={{ color: '#ef4444' }}
                        disabled={deletingId === item.id}
                        onClick={(e) => handleDelete(item.id, e)}
                        title="Delete issue"
                      >
                        {deletingId === item.id ? '…' : '✕'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
              <button
                className="btn btn--secondary btn--sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ← Previous
              </button>
              <span style={{ display: 'flex', alignItems: 'center', fontSize: '0.85rem', color: '#94a3b8', padding: '0 0.5rem' }}>
                Page {page} of {pagination.pages}
              </span>
              <button
                className="btn btn--secondary btn--sm"
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
