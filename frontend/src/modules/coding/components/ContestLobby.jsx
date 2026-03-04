import { useState, useEffect } from 'react';
import { IconBrain, IconDatabase, IconCheck, IconAlertTriangle, IconPlayerPlay, IconLoader2, IconKeyboard } from '@tabler/icons-react';
import { aiApi } from '../../../shared/services/api';
import './ContestLobby.css';

const ALL_TOPICS = [
  'Array', 'Two Pointers', 'Sliding Window', 'Binary Search',
  'Stack', 'Monotonic Stack', 'Queue', 'Heap',
  'Hash Map', 'Linked List', 'Tree', 'BST',
  'Graph', 'BFS', 'DFS', 'Backtracking',
  'Dynamic Programming', 'Greedy', 'Divide & Conquer',
  'Math', 'Bit Manipulation', 'String', 'Trie', 'Union Find',
];

export default function ContestLobby({ onStart, isLoading, genLog }) {
  const [config, setConfig] = useState({
    qcount: 3, time: 60, lang: 'python', difficulty: 'medium', mode: 'bank',
  });
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [aiConfigured, setAiConfigured] = useState(null);

  useEffect(() => {
    aiApi.getStatus().then((res) => setAiConfigured(res.data.configured)).catch(() => setAiConfigured(false));
  }, []);

  const toggleTopic = (topic) => {
    setSelectedTopics((prev) => {
      if (prev.includes(topic)) return prev.filter((t) => t !== topic);
      const next = prev.length >= 3 ? [...prev.slice(1), topic] : [...prev, topic];
      return next;
    });
  };

  const getTopicClass = (topic) => {
    const idx = selectedTopics.indexOf(topic);
    if (idx === -1) return 'topic-tag';
    return `topic-tag sel-${idx + 1}`;
  };

  const canStart =
    config.mode === 'bank' ||
    (config.mode === 'ai' && selectedTopics.length > 0 && aiConfigured);

  const handleStart = () => {
    onStart({ ...config, topics: selectedTopics });
  };

  if (isLoading) {
    return (
      <div className="generating-screen">
        <div className="gen-spinner"><IconLoader2 size={40} className="gen-spin-icon" /></div>
        <div className="gen-title">Generating Your Contest</div>
        <div className="gen-log">{genLog || 'Initializing AI...'}</div>
        <div className="gen-hint">Crafting unique problems just for you</div>
      </div>
    );
  }

  return (
    <div className="lobby">
      <div className="lobby-inner fade-in">
        <h1 className="lobby-title">CodeArena</h1>
        <p className="lobby-sub">AI-powered coding contest platform</p>

        {/* Mode */}
        <div className="lobby-section">
          <div className="section-label">Mode</div>
          <div className="lobby-grid-2">
            <div className={`lobby-opt${config.mode === 'bank' ? ' selected' : ''}`} onClick={() => setConfig((c) => ({ ...c, mode: 'bank' }))}>
              <IconDatabase size={20} />
              <div className="opt-label">Problem Bank</div>
              <div className="opt-sub">Curated problems, works offline</div>
            </div>
            <div className={`lobby-opt${config.mode === 'ai' ? ' selected' : ''}`} onClick={() => setConfig((c) => ({ ...c, mode: 'ai' }))}>
              <IconBrain size={20} />
              <div className="opt-label">AI Generated</div>
              <div className="opt-sub">Fresh unique problems via Groq</div>
            </div>
          </div>
        </div>

        {/* AI Status */}
        {config.mode === 'ai' && (
          <div className="lobby-section">
            <div className="section-label">AI Status</div>
            {aiConfigured === null ? (
              <div className="key-row"><IconLoader2 size={14} className="spin-icon" /> Checking API configuration...</div>
            ) : aiConfigured ? (
              <div className="key-row"><span className="key-set"><IconCheck size={14} /> API key configured on server</span></div>
            ) : (
              <div className="key-warn"><IconAlertTriangle size={14} /> API key not configured. Set GROQ_API_KEY in backend .env file.</div>
            )}
          </div>
        )}

        {/* Topics */}
        {config.mode === 'ai' && (
          <div className="lobby-section">
            <div className="section-label">Topics <span className="label-hint">(pick 1-3, AI will blend them)</span></div>
            <div className="topic-grid">
              {ALL_TOPICS.map((t) => (
                <span key={t} className={getTopicClass(t)} onClick={() => toggleTopic(t)}>{t}</span>
              ))}
            </div>
            <div className="topic-hint">
              {selectedTopics.length === 0
                ? 'Select topics for AI to generate problems'
                : `Selected: ${selectedTopics.join(' + ')}`}
            </div>
          </div>
        )}

        {/* Settings row */}
        <div className="settings-row">
          <div className="lobby-section setting-col">
            <div className="section-label">Questions</div>
            <div className="lobby-grid-2 compact">
              {[3, 5].map((n) => (
                <div key={n} className={`lobby-opt${config.qcount === n ? ' selected' : ''}`} onClick={() => setConfig((c) => ({ ...c, qcount: n }))}>
                  <div className="opt-num">{n}</div>
                  <div className="opt-sub">{n === 3 ? 'Sprint' : 'Standard'}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="lobby-section setting-col">
            <div className="section-label">Time</div>
            <div className="lobby-grid-2 compact">
              {[30, 60].map((t) => (
                <div key={t} className={`lobby-opt${config.time === t ? ' selected' : ''}`} onClick={() => setConfig((c) => ({ ...c, time: t }))}>
                  <div className="opt-num">{t}m</div>
                  <div className="opt-sub">{t === 30 ? 'Quick' : 'Standard'}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="lobby-section setting-col">
            <div className="section-label">Difficulty</div>
            <div className="lobby-grid-2 compact">
              {[['easy', 'Easy'], ['medium', 'Med'], ['hard', 'Hard'], ['mixed', 'Mix']].map(([d, label]) => (
                <div key={d} className={`lobby-opt diff-opt ${d}${config.difficulty === d ? ' selected' : ''}`} onClick={() => setConfig((c) => ({ ...c, difficulty: d }))}>
                  <div className="opt-diff-label">{label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Language */}
        <div className="lobby-section">
          <div className="section-label">Language</div>
          <div className="lang-row">
            {['python', 'javascript', 'java', 'cpp'].map((l) => (
              <button key={l} className={`lang-btn${config.lang === l ? ' selected' : ''}`} onClick={() => setConfig((c) => ({ ...c, lang: l }))}>
                {l === 'cpp' ? 'C++' : l.charAt(0).toUpperCase() + l.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="lobby-footer">
          <button className="btn btn-primary start-btn" onClick={handleStart} disabled={!canStart}>
            <IconPlayerPlay size={16} /> Start Contest
          </button>
          <div className="kbd-hints">
            <IconKeyboard size={14} />
            <span className="kbd">Ctrl+Enter</span> Run
            <span className="kbd">Ctrl+Shift+Enter</span> Submit
          </div>
        </div>
      </div>
    </div>
  );
}
