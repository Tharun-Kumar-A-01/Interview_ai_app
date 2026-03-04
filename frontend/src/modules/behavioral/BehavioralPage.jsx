import { useState, useEffect } from 'react';
import { IconMessageCircle, IconLoader2, IconCpu, IconCircleCheck, IconTrendingUp, IconArrowForward } from '@tabler/icons-react';
import { behavioralApi } from '../../shared/services/api';
import './BehavioralPage.css';

const CATEGORIES = ['leadership', 'conflict', 'teamwork', 'problem_solving', 'communication', 'failure', 'success', 'motivation', 'time_management', 'adaptability', 'technical'];

export default function BehavioralPage() {
  const [questions, setQuestions] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [category, setCategory] = useState('all');
  const [activeQ, setActiveQ] = useState(null);
  const [answer, setAnswer] = useState('');
  const [jobRole, setJobRole] = useState('Software Engineer');
  const [evaluation, setEvaluation] = useState(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    behavioralApi.getQuestions()
      .then((res) => {
        setQuestions(res.data.questions);
        setFiltered(res.data.questions);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    setFiltered(category === 'all' ? questions : questions.filter((q) => q.category === category));
  }, [category, questions]);

  const handleEvaluate = async () => {
    if (!answer.trim() || !activeQ) return;
    setIsEvaluating(true);
    setEvaluation(null);
    try {
      const res = await behavioralApi.evaluate({
        question_id: activeQ.id,
        question: activeQ.question,
        answer,
        job_role: jobRole,
      });
      setEvaluation(res.data);
    } catch (err) {
      alert('Evaluation failed: ' + (err.response?.data?.detail || err.message));
    } finally {
      setIsEvaluating(false);
    }
  };

  const scoreColor = (s) => s >= 80 ? 'var(--green)' : s >= 60 ? 'var(--yellow)' : 'var(--red)';

  if (loading) return <div className="spinner-wrap"><div className="spinner" /></div>;

  return (
    <div className="behavioral-page">
      {/* LEFT: question list */}
      <div className="beh-sidebar">
        <div className="beh-sidebar-header">
          <div className="page-heading"><IconMessageCircle size={16} /> Behavioral</div>
          <select className="cat-sel" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}</option>
            ))}
          </select>
        </div>
        <div className="beh-qlist">
          {filtered.map((q) => (
            <div
              key={q.id}
              className={`beh-qitem${activeQ?.id === q.id ? ' active' : ''}`}
              onClick={() => { setActiveQ(q); setAnswer(''); setEvaluation(null); }}
            >
              <div className="beh-cat-tag">{q.category.replace('_', ' ')}</div>
              <div className="beh-q-text">{q.question}</div>
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT: answer + evaluation */}
      <div className="beh-content">
        {!activeQ ? (
          <div className="beh-empty">
            <IconMessageCircle size={36} style={{ color: 'var(--muted)', marginBottom: 12 }} />
            <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>Select a question to practice</div>
            <div style={{ color: 'var(--muted2)', marginTop: 8, fontSize: '0.85rem' }}>AI will evaluate your answer using the STAR method</div>
          </div>
        ) : (
          <div className="beh-practice fade-in">
            <div className="beh-question-card">
              <div className="beh-cat-chip">{activeQ.category.replace('_', ' ')}</div>
              <div className="beh-question-text">{activeQ.question}</div>
              {activeQ.follow_ups?.length > 0 && (
                <div className="follow-ups">
                  <div className="section-label" style={{ marginBottom: 4 }}>Possible Follow-ups</div>
                  {activeQ.follow_ups.map((f, i) => (
                    <div key={i} className="follow-up-item">• {f}</div>
                  ))}
                </div>
              )}
            </div>

            <div className="beh-controls">
              <div className="control-row">
                <label className="control-label">Job Role</label>
                <input
                  className="role-input"
                  value={jobRole}
                  onChange={(e) => setJobRole(e.target.value)}
                  placeholder="e.g. Software Engineer"
                />
              </div>
            </div>

            <div className="answer-section">
              <div className="section-label">Your Answer</div>
              <div className="star-tips">
                <span className="star-tip s">S — Situation</span>
                <span className="star-tip t">T — Task</span>
                <span className="star-tip a">A — Action</span>
                <span className="star-tip r">R — Result</span>
              </div>
              <textarea
                className="answer-area"
                placeholder="Describe the situation, your task, the actions you took, and the results..."
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />
              <div className="answer-footer">
                <span className="word-count">{answer.split(/\s+/).filter(Boolean).length} words</span>
                <button className="btn btn-primary" onClick={handleEvaluate} disabled={isEvaluating || !answer.trim()}>
                  {isEvaluating ? <><IconLoader2 size={14} className="spin-icon" /> Evaluating...</> : <><IconCpu size={14} /> AI Evaluate</>}
                </button>
              </div>
            </div>

            {evaluation && (
              <div className="eval-result fade-in">
                <div className="eval-header">
                  <div className="eval-score" style={{ color: scoreColor(evaluation.score) }}>
                    {evaluation.score}
                  </div>
                  <div className="eval-score-label">/ 100</div>
                  <div className="eval-feedback">{evaluation.feedback}</div>
                </div>

                {evaluation.star_breakdown && (
                  <div className="star-breakdown">
                    <div className="section-label">STAR Breakdown</div>
                    {Object.entries(evaluation.star_breakdown).map(([k, v]) => (
                      <div key={k} className="star-bar-row">
                        <div className="star-bar-label">{k.charAt(0).toUpperCase() + k.slice(1)}</div>
                        <div className="star-bar-bg">
                          <div className="star-bar-fill" style={{ width: `${(v / 25) * 100}%`, background: scoreColor((v / 25) * 100) }} />
                        </div>
                        <div className="star-bar-val">{v}/25</div>
                      </div>
                    ))}
                  </div>
                )}

                  <div className="eval-cols">
                  <div className="eval-col">
                    <div className="section-label"><IconCircleCheck size={14} /> Strengths</div>
                    {evaluation.strengths?.map((s, i) => <div key={i} className="eval-item strength">{s}</div>)}
                  </div>
                  <div className="eval-col">
                    <div className="section-label"><IconTrendingUp size={14} /> Improvements</div>
                    {evaluation.improvements?.map((s, i) => <div key={i} className="eval-item improvement">{s}</div>)}
                  </div>
                </div>

                {evaluation.follow_up_suggestion && (
                  <div className="follow-up-card">
                    <div className="section-label">Follow-up Question</div>
                    <div className="follow-up-text">{evaluation.follow_up_suggestion}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
