import { IconTrophy, IconCheck, IconX, IconMinus, IconCircle, IconRefresh, IconDeviceFloppy } from '@tabler/icons-react';
import './Scoreboard.css';

export default function Scoreboard({ questions, statuses, codes, scores, solved, qTimes, config, onNew, onSave }) {
  const totalTime = Object.values(qTimes || {}).reduce((a, b) => a + b, 0);
  const em = Math.floor(totalTime / 60);
  const es = totalTime % 60;
  const totalScore = Object.values(scores || {}).reduce((a, b) => a + b, 0);

  const statusIcon = (st) => {
    if (st === 'solved') return <IconCheck size={14} style={{ color: 'var(--green)' }} />;
    if (st === 'wrong') return <IconX size={14} style={{ color: 'var(--red)' }} />;
    if (st === 'attempted') return <IconMinus size={14} style={{ color: 'var(--yellow)' }} />;
    return <IconCircle size={14} style={{ color: 'var(--muted)' }} />;
  };

  return (
    <div className="scoreboard fade-in">
      {solved > 0 && <div className="confetti-wrap">{Array.from({ length: 40 }).map((_, i) => (
        <div key={i} className="confetti-piece" style={{
          left: `${Math.random() * 100}%`, animationDelay: `${Math.random() * 2}s`,
          background: ['var(--green)', 'var(--blue)', 'var(--yellow)', 'var(--purple)', 'var(--red)'][i % 5],
        }} />
      ))}</div>}

      <div className="sb-icon"><IconTrophy size={28} /></div>
      <div className="sb-title">Contest Complete</div>
      <div className="sb-sub">
        {solved}/{questions.length} solved · {totalScore} pts · {em}m {es.toString().padStart(2, '0')}s
      </div>

      <div className="sb-table">
        <div className="sb-row sb-header">
          <div>#</div>
          <div>Problem</div>
          <div>Status</div>
          <div>Time</div>
          <div>Points</div>
        </div>
        {questions.map((q, i) => {
          const st = statuses[i];
          const pts = scores?.[i] || 0;
          const qt = qTimes?.[i] || 0;
          const qm = Math.floor(qt / 60);
          const qs = qt % 60;
          return (
            <div key={i} className="sb-row">
              <div className="sb-num">{i + 1}</div>
              <div className="sb-qname">
                {q.title}
                <span className={`diff-tag diff-${q.difficulty?.toLowerCase()}`} style={{ marginLeft: 8, padding: '1px 6px', fontSize: '0.62rem' }}>
                  {q.difficulty}
                </span>
              </div>
              <div>{statusIcon(st)}</div>
              <div className="sb-time">{qm}:{qs.toString().padStart(2, '0')}</div>
              <div className="sb-pts">+{pts}</div>
            </div>
          );
        })}
      </div>

      <div className="sb-actions">
        <button className="btn btn-secondary" onClick={onNew}><IconRefresh size={14} /> New Contest</button>
        <button className="btn btn-primary" onClick={onSave}><IconDeviceFloppy size={14} /> Save Session</button>
      </div>
    </div>
  );
}
