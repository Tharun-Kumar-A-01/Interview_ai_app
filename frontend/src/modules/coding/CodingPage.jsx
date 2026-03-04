import { useState, useEffect, useRef, useCallback } from 'react';
import { IconBolt, IconClock, IconX, IconCheck, IconArrowRight, IconTrophy, IconAlertTriangle } from '@tabler/icons-react';
import ContestLobby from './components/ContestLobby';
import CodeEditor from './components/CodeEditor';
import ProblemPanel from './components/ProblemPanel';
import ConsolePanel from './components/ConsolePanel';
import Scoreboard from './components/Scoreboard';
import { codingApi, aiApi } from '../../shared/services/api';
import { progressApi } from '../../shared/services/api';
import './CodingPage.css';

const MAX_FOCUS_VIOLATIONS = 3;

/* ── Toast system ─────────────────────────────────────────────────── */
function useToast() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type = 'warn') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
  }, []);
  return { toasts, add };
}

function ToastContainer({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 100000, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {toasts.map(t => (
        <div key={t.id} className={`ca-toast ca-toast-${t.type}`}>
          <IconAlertTriangle size={14} /> {t.msg}
        </div>
      ))}
    </div>
  );
}

export default function CodingPage() {
  const [phase, setPhase] = useState('lobby'); // lobby | arena | scoreboard
  const [isLoading, setIsLoading] = useState(false);
  const [genLog, setGenLog] = useState('');
  const [config, setConfig] = useState(null);

  const [questions, setQuestions] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [codes, setCodes] = useState({});
  const [statuses, setStatuses] = useState({});
  const [scores, setScores] = useState({});
  const [hintsUsed, setHintsUsed] = useState({});
  const [notes, setNotes] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [startTime, setStartTime] = useState(null);
  const [solved, setSolved] = useState(0);
  const [activeTab, setActiveTab] = useState('Problem');
  const [qTimes, setQTimes] = useState({});

  const [testCases, setTestCases] = useState([]);
  const [runStatus, setRunStatus] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resultOverlay, setResultOverlay] = useState(null);

  const timerRef = useRef(null);
  const runRef = useRef(null);
  const submitRef = useRef(null);
  const focusViolationRef = useRef(0);
  const endContestRef = useRef(null);

  const { toasts, add: addToast } = useToast();
  const [violations, setViolations] = useState([]);
  const [terminated, setTerminated] = useState(false);

  const q = questions[currentQ];
  const codeKey = `${currentQ}_${config?.lang}`;
  const code = codes[codeKey] || '';

  // Keep refs current for keyboard shortcuts
  runRef.current = null;
  submitRef.current = null;

  /* ── Focus violation tracking ────────────────────────────────────── */
  const addFocusViolation = useCallback((type) => {
    setViolations(prev => [...prev, { type, time: Date.now() }]);
    const MSGS = { tab_switch: 'Tab switch detected!', fullscreen_exit: 'Fullscreen is mandatory! Re-entering...' };
    addToast(MSGS[type] || 'Violation detected', 'error');
    focusViolationRef.current += 1;
    const count = focusViolationRef.current;
    if (count >= MAX_FOCUS_VIOLATIONS) {
      addToast(`${MAX_FOCUS_VIOLATIONS} focus violations — contest terminated!`, 'error');
      setTimeout(() => { setTerminated(true); endContestRef.current?.(); }, 500);
    } else {
      addToast(`Warning ${count}/${MAX_FOCUS_VIOLATIONS} — contest terminates at ${MAX_FOCUS_VIOLATIONS}`, 'error');
    }
  }, [addToast]);

  /* ── Anti-cheat + fullscreen enforcement (arena phase) ───────────── */
  useEffect(() => {
    if (phase !== 'arena') return;
    // Ensure fullscreen on arena start
    if (!document.fullscreenElement) {
      const el = document.documentElement;
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    }
    const onKey = (e) => {
      const ctrl = e.ctrlKey || e.metaKey;
      // Block dev tools and copy/paste — but allow Ctrl+Enter (run/submit)
      const blocked =
        (ctrl && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase())) ||
        (ctrl && e.key === 'Tab') ||
        (e.altKey && e.key === 'Tab') ||
        e.key === 'F12';
      if (blocked) { e.preventDefault(); addToast('Keyboard shortcut blocked!', 'warn'); }
    };
    const onContext = (e) => { e.preventDefault(); addToast('Right-click disabled during contest', 'warn'); };
    const onBlur = () => addFocusViolation('tab_switch');
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        addFocusViolation('fullscreen_exit');
        setTimeout(() => {
          const el = document.documentElement;
          if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
          else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        }, 300);
      }
    };

    document.addEventListener('keydown', onKey, true);
    document.addEventListener('contextmenu', onContext, true);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('contextmenu', onContext, true);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [phase, addFocusViolation, addToast]);

  /* ── Exit fullscreen on scoreboard ───────────────────────────────── */
  useEffect(() => {
    if (phase === 'scoreboard' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, [phase]);

  // ===== TIMER =====
  useEffect(() => {
    if (phase !== 'arena') return;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) { clearInterval(timerRef.current); handleEndContest(); return 0; }
        return t - 1;
      });
      setQTimes((prev) => ({ ...prev, [currentQ]: (prev[currentQ] || 0) + 1 }));
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [phase, currentQ]);

  // ===== KEYBOARD SHORTCUTS =====
  useEffect(() => {
    if (phase !== 'arena') return;
    const handler = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'Enter') { e.preventDefault(); handleSubmit(); }
      else if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); handleRun(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, currentQ, config, codes, questions]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // ===== LOBBY START =====
  const handleStart = async (cfg) => {
    setConfig(cfg);
    setIsLoading(true);
    try {
      let qs = [];
      if (cfg.mode === 'ai') {
        setGenLog('Connecting to AI...');
        const res = await aiApi.generateQuestions({
          topics: cfg.topics, difficulty: cfg.difficulty,
          qcount: cfg.qcount, model: 'llama-3.3-70b-versatile',
        });
        qs = res.data.questions;
      } else {
        const res = await codingApi.getProblems({ difficulty: cfg.difficulty });
        const pool = res.data.problems.sort(() => Math.random() - 0.5);
        qs = pool.slice(0, cfg.qcount);
      }
      if (!qs.length) throw new Error('No questions available');

      const initStatuses = {};
      const initCodes = {};
      qs.forEach((q, i) => {
        initStatuses[i] = 'unattempted';
        // Load starter code template
        const starter = q.starterCode?.[cfg.lang] || '';
        if (starter) initCodes[`${i}_${cfg.lang}`] = starter;
      });

      setQuestions(qs);
      setStatuses(initStatuses);
      setCodes(initCodes);
      setScores({});
      setHintsUsed({});
      setQTimes({});
      setCurrentQ(0);
      setTimeLeft(cfg.time * 60);
      setStartTime(Date.now());
      setSolved(0);
      setPhase('arena');
      setTestCases(qs[0]?.testCases?.map((tc) => ({ ...tc })) || []);
      setRunStatus('');
    } catch (err) {
      alert('Failed to start contest: ' + (err.response?.data?.detail || err.message));
    } finally {
      setIsLoading(false);
      setGenLog('');
    }
  };

  // ===== LOAD QUESTION =====
  const loadQuestion = useCallback((idx) => {
    setCurrentQ(idx);
    setActiveTab('Problem');
    setRunStatus('');
    setTestCases((questions[idx]?.testCases || []).map((tc) => ({ ...tc })));
    // Load starter code if no saved code
    if (config && !codes[`${idx}_${config.lang}`]) {
      const starter = questions[idx]?.starterCode?.[config.lang] || '';
      if (starter) setCodes((prev) => ({ ...prev, [`${idx}_${config.lang}`]: starter }));
    }
  }, [questions, config, codes]);

  // ===== RUN CODE =====
  const handleRun = async () => {
    if (!q || !code.trim()) return;
    setIsRunning(true);
    setRunStatus('Running...');
    try {
      const res = await codingApi.runCode({
        code, lang: config.lang, question_id: q.id,
        test_cases: q.testCases, function_name: q.functionName,
      });
      const results = res.data.results;
      const updatedTCs = q.testCases.map((tc, i) => ({
        ...tc, _result: results[i]?.result, _status: results[i]?.pass ? 'pass' : 'fail',
      }));
      setTestCases(updatedTCs);
      setRunStatus(`${res.data.passed}/${res.data.total} passed`);
      setStatuses((prev) => ({
        ...prev, [currentQ]: prev[currentQ] === 'unattempted' ? 'attempted' : prev[currentQ],
      }));
    } catch (err) {
      setRunStatus('Error: ' + (err.response?.data?.detail || err.message));
    } finally {
      setIsRunning(false);
    }
  };

  // ===== SUBMIT CODE =====
  const handleSubmit = async () => {
    if (!q || !code.trim()) return;
    setIsSubmitting(true);
    setRunStatus('Submitting...');
    try {
      const res = await codingApi.submitCode({
        code, lang: config.lang, question_id: q.id,
        question_title: q.title, question_difficulty: q.difficulty,
        test_cases: q.testCases, function_name: q.functionName,
        points: q.points, time_spent: qTimes[currentQ] || 0,
        hints_used: (hintsUsed[currentQ] || []).length,
      });
      const { accepted, passed, total, points, results } = res.data;
      const updatedTCs = q.testCases.map((tc, i) => ({
        ...tc, _result: results[i]?.result, _status: results[i]?.pass ? 'pass' : 'fail',
      }));
      setTestCases(updatedTCs);
      if (accepted) {
        setStatuses((prev) => ({ ...prev, [currentQ]: 'solved' }));
        setScores((prev) => ({ ...prev, [currentQ]: points }));
        setSolved((s) => s + 1);
      } else {
        setStatuses((prev) => ({ ...prev, [currentQ]: 'wrong' }));
      }
      setResultOverlay({ accepted, passed, total, points });
      setRunStatus('');
    } catch (err) {
      setRunStatus('Error: ' + (err.response?.data?.detail || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevealHint = (hintIdx) => {
    setHintsUsed((prev) => {
      const existing = prev[currentQ] || [];
      if (existing.includes(hintIdx)) return prev;
      return { ...prev, [currentQ]: [...existing, hintIdx] };
    });
    setScores((prev) => ({ ...prev, [currentQ]: Math.max(0, (prev[currentQ] || 0) - 5) }));
  };

  const handleEndContest = useCallback(() => {
    clearInterval(timerRef.current);
    setPhase('scoreboard');
  }, []);

  // Wire up ref for anti-cheat termination
  endContestRef.current = handleEndContest;

  const handleSaveSession = async () => {
    try {
      const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
      await progressApi.saveSession({
        id: String(startTime), date: new Date(startTime).toISOString(),
        lang: config.lang, topics: config.topics || [],
        score: totalScore, solved, total: questions.length, mode: config.mode,
        questions: questions.map((q, i) => ({
          title: q.title, difficulty: q.difficulty, patterns: q.patterns,
          status: statuses[i] || 'unattempted', code: codes[`${i}_${config.lang}`] || '',
        })),
      });
      alert('Session saved!');
    } catch (err) {
      alert('Save failed: ' + err.message);
    }
  };

  const handleLanguageChange = (lang) => {
    const saved = codes[`${currentQ}_${lang}`];
    const starter = q?.starterCode?.[lang] || '';
    if (!saved && starter) {
      setCodes((prev) => ({ ...prev, [`${currentQ}_${lang}`]: starter }));
    }
    setConfig((c) => ({ ...c, lang }));
  };

  if (phase === 'lobby') {
    return <ContestLobby onStart={handleStart} isLoading={isLoading} genLog={genLog} />;
  }

  if (phase === 'scoreboard') {
    return (
      <Scoreboard
        questions={questions} statuses={statuses} codes={codes} scores={scores}
        solved={solved} qTimes={qTimes} config={config}
        terminated={terminated} violations={violations}
        onNew={() => { setPhase('lobby'); setQuestions([]); setViolations([]); setTerminated(false); focusViolationRef.current = 0; }}
        onSave={handleSaveSession}
      />
    );
  }

  const timerClass = timeLeft < 120 ? 'timer danger' : timeLeft < 300 ? 'timer warning' : 'timer';
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);

  return (
    <div className="arena">
      <ToastContainer toasts={toasts} />
      {/* TOP BAR */}
      <div className="topbar">
        <div className="tb-logo"><IconBolt size={16} /> CodeArena</div>
        <div className="tb-qlist">
          {questions.map((_, i) => {
            const st = statuses[i];
            let cls = 'qnum';
            if (i === currentQ) cls += ' active';
            if (st === 'solved') cls += ' solved';
            else if (st === 'wrong') cls += ' wrong';
            else if (st === 'attempted') cls += ' attempted';
            return <div key={i} className={cls} onClick={() => loadQuestion(i)}>{i + 1}</div>;
          })}
        </div>
        <div className="timer-wrap">
          <IconClock size={14} className="timer-icon" />
          <span className={timerClass}>{formatTime(timeLeft)}</span>
        </div>
        {violations.length > 0 && (
          <div className="badge" style={{ color: 'var(--red)', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>
            <IconAlertTriangle size={13} /> {focusViolationRef.current}/{MAX_FOCUS_VIOLATIONS}
          </div>
        )}
        <div className="badge">Score: <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{totalScore}</span></div>
        <button className="btn btn-danger" onClick={() => { if (window.confirm('End contest?')) handleEndContest(); }}>End</button>
      </div>

      {/* BODY */}
      <div className="arena-body">
        <ProblemPanel
          question={q} index={currentQ} activeTab={activeTab} onTabChange={setActiveTab}
          hints={q?.hints} hintsUsed={hintsUsed[currentQ] || []}
          onRevealHint={handleRevealHint}
          notes={notes[currentQ] || ''} onNotesChange={(v) => setNotes((n) => ({ ...n, [currentQ]: v }))}
        />
        <div className="resizer" />
        <div className="right-panel">
          <div className="editor-wrap">
            <CodeEditor
              code={code} language={config?.lang || 'python'}
              onChange={(val) => setCodes((prev) => ({ ...prev, [codeKey]: val }))}
            />
          </div>
          <ConsolePanel
            testCases={testCases} runStatus={runStatus}
            onRun={handleRun} onSubmit={handleSubmit}
            isRunning={isRunning} isSubmitting={isSubmitting}
            language={config?.lang || 'python'} onLanguageChange={handleLanguageChange}
          />
        </div>
      </div>

      {/* RESULT OVERLAY */}
      {resultOverlay && (
        <div className="result-overlay" onClick={() => setResultOverlay(null)}>
          <div className="result-box fade-in" onClick={(e) => e.stopPropagation()}>
            <div className="result-icon-wrap" style={{ color: resultOverlay.accepted ? 'var(--green)' : 'var(--red)' }}>
              {resultOverlay.accepted ? <IconCheck size={32} /> : <IconX size={32} />}
            </div>
            <div className="result-title">{resultOverlay.accepted ? 'Accepted' : 'Wrong Answer'}</div>
            <div className="result-sub">
              {resultOverlay.accepted
                ? `All ${resultOverlay.total} test cases passed`
                : `${resultOverlay.passed}/${resultOverlay.total} test cases passed`}
            </div>
            <div className="result-stats">
              <div className="rs">
                <div className="rs-num" style={{ color: resultOverlay.accepted ? 'var(--green)' : 'var(--red)' }}>
                  {resultOverlay.passed}/{resultOverlay.total}
                </div>
                <div className="rs-label">Test Cases</div>
              </div>
              <div className="rs">
                <div className="rs-num" style={{ color: 'var(--yellow)' }}>+{resultOverlay.points}</div>
                <div className="rs-label">Points</div>
              </div>
            </div>
            <div className="result-actions">
              <button className="btn btn-secondary" onClick={() => setResultOverlay(null)}>Continue</button>
              {currentQ + 1 < questions.length ? (
                <button className="btn btn-primary" onClick={() => { setResultOverlay(null); loadQuestion(currentQ + 1); }}>
                  Next <IconArrowRight size={14} />
                </button>
              ) : (
                <button className="btn btn-primary" onClick={() => { setResultOverlay(null); handleEndContest(); }}>
                  Results <IconTrophy size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
