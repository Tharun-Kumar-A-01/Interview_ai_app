import { useState } from 'react';
import { IconPlayerPlay, IconCheck, IconLoader2, IconTestPipe } from '@tabler/icons-react';
import './ConsolePanel.css';

export default function ConsolePanel({ testCases, runStatus, onRun, onSubmit, isRunning, isSubmitting, language, onLanguageChange }) {
  const [activeTC, setActiveTC] = useState(0);
  const [activeTab, setActiveTab] = useState('testcases');

  const tc = testCases?.[activeTC];

  return (
    <div className="console-panel">
      <div className="console-header">
        <select className="lang-sel" value={language} onChange={(e) => onLanguageChange(e.target.value)}>
          <option value="python">Python</option>
          <option value="javascript">JavaScript</option>
          <option value="java">Java</option>
          <option value="cpp">C++</option>
        </select>
        <div className="console-tabs">
          <div className={`ctab${activeTab === 'testcases' ? ' active' : ''}`} onClick={() => setActiveTab('testcases')}>
            <IconTestPipe size={12} /> Tests
          </div>
          <div className={`ctab${activeTab === 'output' ? ' active' : ''}`} onClick={() => setActiveTab('output')}>Output</div>
        </div>
        <div className="run-status">{runStatus}</div>
        <div className="editor-actions">
          <button className="btn btn-secondary" onClick={onRun} disabled={isRunning}>
            {isRunning ? <IconLoader2 size={13} className="spin-icon" /> : <IconPlayerPlay size={13} />} Run
          </button>
          <button className="btn btn-primary submit-btn" onClick={onSubmit} disabled={isSubmitting}>
            {isSubmitting ? <IconLoader2 size={13} className="spin-icon" /> : <IconCheck size={13} />} Submit
          </button>
        </div>
      </div>

      <div className="console-body">
        {activeTab === 'testcases' && testCases?.length > 0 && (
          <>
            <div className="tc-grid">
              {testCases.map((tc, i) => (
                <div
                  key={i}
                  className={`tc-btn${i === activeTC ? ' active' : ''}${tc._status === 'pass' ? ' pass' : tc._status === 'fail' ? ' fail' : ''}`}
                  onClick={() => setActiveTC(i)}
                >
                  Case {i + 1}
                </div>
              ))}
            </div>
            {tc && (
              <div className="tc-detail">
                {Object.entries(tc.input || {}).map(([k, v]) => (
                  <div key={k} className="tc-row">
                    <span className="tc-key">{k} =</span>
                    <span className="tc-val">{JSON.stringify(v)}</span>
                  </div>
                ))}
                <div className="tc-row">
                  <span className="tc-key">Expected:</span>
                  <span className="tc-val">{JSON.stringify(tc.expected)}</span>
                </div>
                {tc._result !== undefined && (
                  <div className="tc-row">
                    <span className="tc-key">Got:</span>
                    <span className={`tc-val ${tc._status === 'pass' ? 'tc-pass' : 'tc-fail'}`}>
                      {JSON.stringify(tc._result)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
        {activeTab === 'output' && (
          <div className="output-info">Run your code to see output.</div>
        )}
        {activeTab === 'testcases' && !testCases?.length && (
          <div className="output-info">Select a question to see test cases.</div>
        )}
      </div>
    </div>
  );
}
