import { IconFileText, IconBulb, IconNote, IconClock, IconEye } from '@tabler/icons-react';
import './ProblemPanel.css';

export default function ProblemPanel({ question, index, activeTab, onTabChange, hints, hintsUsed, onRevealHint, notes, onNotesChange }) {
  if (!question) return null;

  const diff = question.difficulty?.toLowerCase();
  const tabIcons = { Problem: IconFileText, Hints: IconBulb, Notes: IconNote };

  return (
    <div className="problem-panel">
      <div className="panel-tabs">
        {['Problem', 'Hints', 'Notes'].map((tab) => {
          const Icon = tabIcons[tab];
          return (
            <div key={tab} className={`ptab${activeTab === tab ? ' active' : ''}`} onClick={() => onTabChange(tab)}>
              <Icon size={13} /> {tab}
            </div>
          );
        })}
      </div>

      {activeTab === 'Problem' && (
        <div className="panel-content fade-in">
          <div className="q-title">{index + 1}. {question.title}</div>
          <div className="q-meta">
            <span className={`diff-tag diff-${diff}`}>{question.difficulty}</span>
            {(question.patterns || []).map((p) => (
              <span key={p} className="pattern-chip">{p}</span>
            ))}
            <span className="q-time-pts"><IconClock size={12} /> ~{question.timeEst} · {question.points} pts</span>
          </div>
          <div className="q-body" dangerouslySetInnerHTML={{ __html: question.description }} />

          {(question.examples || []).map((ex, i) => (
            <div key={i} className="example-box">
              <div className="ex-label">Example {i + 1}</div>
              <div className="ex-line"><span className="ex-key">Input: </span><span className="ex-val">{ex.input}</span></div>
              <div className="ex-line"><span className="ex-key">Output: </span><span className="ex-val">{ex.output}</span></div>
              {ex.explanation && (
                <div className="ex-line"><span className="ex-key">Explanation: </span><span className="ex-val">{ex.explanation}</span></div>
              )}
            </div>
          ))}

          {question.constraints?.length > 0 && (
            <div className="constraint-box">
              <div className="c-title">Constraints</div>
              <ul>
                {question.constraints.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {activeTab === 'Hints' && (
        <div className="panel-content fade-in">
          <div className="section-label">Hints (costs −5 pts each)</div>
          {(question.hints || []).map((hint, i) => {
            const revealed = hintsUsed?.includes(i);
            return (
              <div key={i}>
                {revealed ? (
                  <div className="hint-box">
                    <div className="hint-label">Hint {i + 1}</div>
                    {hint}
                  </div>
                ) : (
                  <button className="btn btn-secondary" style={{ marginBottom: 8, width: '100%' }} onClick={() => onRevealHint(i)}>
                    <IconEye size={14} /> Reveal Hint {i + 1} (−5 pts)
                  </button>
                )}
              </div>
            );
          })}
          {!question.hints?.length && <div className="muted-text">No hints available.</div>}
        </div>
      )}

      {activeTab === 'Notes' && (
        <div className="panel-content fade-in">
          <div className="section-label">Scratch Notes</div>
          <textarea
            className="notes-area"
            placeholder="Jot down your approach, edge cases..."
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
