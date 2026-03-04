import { useState, useEffect } from 'react';
import { IconChartBar, IconCheck, IconX, IconMinus, IconCircle, IconTrash, IconCpu, IconDatabase, IconInbox } from '@tabler/icons-react';
import { progressApi } from '../../shared/services/api';
import './ProgressPage.css';

export default function ProgressPage() {
  const [stats, setStats] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([progressApi.getStats(), progressApi.getSessions()])
      .then(([statsRes, sessionsRes]) => {
        setStats(statsRes.data);
        setSessions(sessionsRes.data.sessions);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this session?')) return;
    await progressApi.deleteSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const statusIcon = (st) => {
    if (st === 'solved') return <IconCheck size={13} style={{ color: 'var(--green)' }} />;
    if (st === 'wrong') return <IconX size={13} style={{ color: 'var(--red)' }} />;
    if (st === 'attempted') return <IconMinus size={13} style={{ color: 'var(--yellow)' }} />;
    return <IconCircle size={13} style={{ color: 'var(--muted)' }} />;
  };

  if (loading) return <div className="spinner-wrap"><div className="spinner" /></div>;

  const diffColors = { Easy: 'var(--green)', Medium: 'var(--yellow)', Hard: 'var(--red)' };

  return (
    <div className="progress-page">
      <div className="progress-header">
        <h1><IconChartBar size={22} /> Progress Tracker</h1>
        <p className="page-sub">Track your interview performance over time</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-num">{stats?.total_sessions ?? 0}</div>
          <div className="stat-label">Sessions</div>
        </div>
        <div className="stat-card">
          <div className="stat-num" style={{ color: 'var(--green)' }}>{stats?.total_problems_solved ?? 0}</div>
          <div className="stat-label">Problems Solved</div>
        </div>
        <div className="stat-card">
          <div className="stat-num" style={{ color: 'var(--blue)' }}>{stats?.avg_score ?? 0}</div>
          <div className="stat-label">Avg Score</div>
        </div>
        <div className="stat-card">
          <div className="stat-num" style={{ color: 'var(--yellow)' }}>{stats?.best_score ?? 0}</div>
          <div className="stat-label">Best Score</div>
        </div>
      </div>

      {stats && (
        <div className="section-card" style={{ marginBottom: 20 }}>
          <div className="section-label">Problems by Difficulty</div>
          <div className="diff-bars">
            {Object.entries(stats.difficulty_breakdown || {}).map(([d, count]) => (
              <div key={d} className="diff-bar-row">
                <div className="diff-bar-label" style={{ color: diffColors[d] }}>{d}</div>
                <div className="diff-bar-bg">
                  <div className="diff-bar-fill" style={{ width: `${Math.min(count * 20, 100)}%`, background: diffColors[d] }} />
                </div>
                <div className="diff-bar-count">{count}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="sessions-section">
        <div className="sessions-header">
          <div className="section-label" style={{ margin: 0 }}>Recent Sessions</div>
        </div>
        {sessions.length === 0 ? (
          <div className="empty-state">
            <IconInbox size={28} style={{ color: 'var(--muted)', marginBottom: 8 }} />
            <div>No sessions yet. Complete a coding contest to see your progress!</div>
          </div>
        ) : (
          <div className="session-list">
            {sessions.map((s) => (
              <div key={s.id} className="session-card">
                <div className="session-top">
                  <div className="session-date">{new Date(s.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                  <div className="session-score" style={{ color: 'var(--accent)' }}>{s.score} pts</div>
                  <button className="delete-btn" onClick={() => handleDelete(s.id)}><IconTrash size={13} /></button>
                </div>
                <div className="session-meta">
                  <span className="meta-chip">{s.lang}</span>
                  <span className="meta-chip">{s.mode === 'ai' ? <><IconCpu size={11} /> AI</> : <><IconDatabase size={11} /> Bank</>}</span>
                  <span className="meta-chip">{s.solved}/{s.total} solved</span>
                  {s.topics?.length > 0 && <span className="meta-chip">{s.topics.join(', ')}</span>}
                </div>
                <div className="session-questions">
                  {(s.questions || []).map((q, i) => (
                    <div key={i} className="sq-item">
                      <span className={`diff-tag diff-${q.difficulty?.toLowerCase()}`} style={{ padding: '1px 6px', fontSize: '0.62rem' }}>
                        {q.difficulty}
                      </span>
                      <span className="sq-title">{q.title}</span>
                      <span className="sq-status">{statusIcon(q.status)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
