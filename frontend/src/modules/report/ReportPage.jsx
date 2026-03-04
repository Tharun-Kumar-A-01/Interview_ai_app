import { useState } from 'react';
import { IconFileAnalytics, IconLoader2, IconCpu, IconCircleCheck, IconTrendingUp, IconArrowLeft, IconPinnedFilled } from '@tabler/icons-react';
import { aiApi, progressApi } from '../../shared/services/api';
import './ReportPage.css';

export default function ReportPage() {
  const [sessions, setSessions] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedSession, setSelectedSession] = useState(null);
  const [report, setReport] = useState(null);
  const [generating, setGenerating] = useState(false);

  const loadSessions = async () => {
    const res = await progressApi.getSessions();
    setSessions(res.data.sessions);
    setLoaded(true);
  };

  const generateReport = async () => {
    if (!selectedSession) return;
    setGenerating(true);
    setReport(null);
    try {
      const res = await aiApi.generateReport({ session_data: selectedSession });
      setReport(res.data);
    } catch (err) {
      alert('Report generation failed: ' + (err.response?.data?.detail || err.message));
    } finally {
      setGenerating(false);
    }
  };

  const recColor = (r) => {
    if (!r) return 'var(--muted2)';
    if (r.includes('Strong')) return 'var(--green)';
    if (r === 'Hire') return '#00c4b4';
    if (r === 'Consider') return 'var(--yellow)';
    return 'var(--red)';
  };

  const scoreColor = (s) => s >= 80 ? 'var(--green)' : s >= 60 ? 'var(--yellow)' : 'var(--red)';

  return (
    <div className="report-page">
      <div className="report-header">
        <h1><IconFileAnalytics size={22} /> Assessment Reports</h1>
        <p className="page-sub">Generate AI-powered comprehensive interview reports</p>
      </div>

      {!loaded ? (
        <div className="load-section">
          <div className="info-card">
            <IconFileAnalytics size={28} style={{ color: 'var(--muted)', marginBottom: 8 }} />
            <p>Load your saved sessions to generate a detailed assessment report</p>
            <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={loadSessions}>Load Sessions</button>
          </div>
        </div>
      ) : (
        <div className="report-layout">
          <div className="report-sidebar">
            <div className="section-label">Select Session</div>
            {sessions.length === 0 ? (
              <div className="empty-hint">No sessions found. Complete a coding contest first.</div>
            ) : (
              sessions.map((s) => (
                <div key={s.id} className={`session-pick${selectedSession?.id === s.id ? ' active' : ''}`}
                  onClick={() => { setSelectedSession(s); setReport(null); }}>
                  <div className="sp-date">{new Date(s.date).toLocaleDateString()}</div>
                  <div className="sp-score">{s.score} pts · {s.solved}/{s.total} solved</div>
                  <div className="sp-lang">{s.lang} · {s.mode}</div>
                </div>
              ))
            )}
          </div>

          <div className="report-content">
            {!selectedSession ? (
              <div className="empty-state" style={{ height: '50%' }}>
                <IconArrowLeft size={20} style={{ color: 'var(--muted)' }} />
                <div style={{ marginTop: 8 }}>Select a session to generate a report</div>
              </div>
            ) : !report ? (
              <div className="generate-prompt fade-in">
                <div className="session-summary">
                  <div className="section-label">Selected Session</div>
                  <div className="ss-date">{new Date(selectedSession.date).toLocaleString()}</div>
                  <div className="ss-meta">
                    <span>{selectedSession.lang}</span>
                    <span>{selectedSession.solved}/{selectedSession.total} solved</span>
                    <span>{selectedSession.score} pts</span>
                  </div>
                </div>
                <button className="btn btn-primary" onClick={generateReport} disabled={generating}>
                  {generating ? <><IconLoader2 size={14} className="spin-icon" /> Generating...</> : <><IconCpu size={14} /> Generate AI Report</>}
                </button>
              </div>
            ) : (
              <div className="report-result fade-in">
                <div className="rec-banner" style={{ borderColor: recColor(report.recommendation), background: recColor(report.recommendation) + '15' }}>
                  <div className="rec-label">Recommendation</div>
                  <div className="rec-value" style={{ color: recColor(report.recommendation) }}>{report.recommendation}</div>
                  <div className="overall-score" style={{ color: recColor(report.recommendation) }}>{report.overall_score}/100</div>
                </div>

                <div className="card report-summary">
                  <div className="section-label">Executive Summary</div>
                  <p>{report.summary}</p>
                </div>

                <div className="card">
                  <div className="section-label">Score Breakdown</div>
                  <div className="score-grid">
                    {[
                      { label: 'Technical', key: 'technical_score' },
                      { label: 'Problem Solving', key: 'problem_solving_score' },
                      { label: 'Behavioral', key: 'behavioral_score' },
                      { label: 'Communication', key: 'communication_score' },
                    ].map(({ label, key }) => (
                      <div key={key} className="score-item">
                        <div className="score-circle" style={{ borderColor: scoreColor(report[key]) }}>
                          <span style={{ color: scoreColor(report[key]) }}>{report[key]}</span>
                        </div>
                        <div className="score-label">{label}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="two-col">
                  <div className="card">
                    <div className="section-label"><IconCircleCheck size={14} /> Key Strengths</div>
                    {report.key_strengths?.map((s, i) => <div key={i} className="eval-item strength">{s}</div>)}
                  </div>
                  <div className="card">
                    <div className="section-label"><IconTrendingUp size={14} /> Areas for Improvement</div>
                    {report.areas_for_improvement?.map((s, i) => <div key={i} className="eval-item improvement">{s}</div>)}
                  </div>
                </div>

                {report.detailed_feedback && (
                  <div className="card">
                    <div className="section-label">Detailed Feedback</div>
                    {Object.entries(report.detailed_feedback).map(([k, v]) => v && v !== 'N/A' && (
                      <div key={k} className="feedback-section">
                        <div className="fb-title">{k.charAt(0).toUpperCase() + k.slice(1)}</div>
                        <div className="fb-text">{v}</div>
                      </div>
                    ))}
                  </div>
                )}

                {report.next_steps && (
                  <div className="card next-steps-card">
                    <div className="section-label"><IconPinnedFilled size={14} /> Next Steps</div>
                    <p>{report.next_steps}</p>
                  </div>
                )}

                <button className="btn btn-secondary" onClick={() => setReport(null)}><IconArrowLeft size={14} /> New Report</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
