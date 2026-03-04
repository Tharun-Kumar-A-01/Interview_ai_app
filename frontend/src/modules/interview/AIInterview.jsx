/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect, useRef, useCallback } from 'react';
import { IconMicrophone, IconMicrophoneOff, IconLoader2, IconSend, IconArrowRight, IconAlertTriangle, IconEye, IconEyeOff, IconMinus, IconPlayerSkipForward, IconShieldOff } from '@tabler/icons-react';
import { interviewApi } from '../../shared/services/api';
import './InterviewPage.css';

const TOTAL_QUESTIONS = 6;
const SILENCE_MS = 3000;
const MAX_WARNINGS = 5;
const MAX_FOCUS_VIOLATIONS = 3;

const DOMAINS = [
  { id: 'frontend', label: 'Frontend Development', sub: 'HTML, CSS, JavaScript, React' },
  { id: 'backend', label: 'Backend Development', sub: 'APIs, Databases, System Design' },
  { id: 'ai', label: 'AI & Machine Learning', sub: 'Models, Training, Neural Networks' },
  { id: 'data_structures', label: 'Data Structures & Algorithms', sub: 'Arrays, Trees, Graphs, Complexity' },
];

/* ── MediaPipe loader ─────────────────────────────────────────────────── */
function loadMediaPipe() {
  return new Promise((resolve, reject) => {
    if (window._mpReady) { resolve(); return; }
    const s1 = document.createElement('script');
    s1.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js';
    s1.crossOrigin = 'anonymous';
    s1.onload = () => {
      const s2 = document.createElement('script');
      s2.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js';
      s2.crossOrigin = 'anonymous';
      s2.onload = () => { window._mpReady = true; resolve(); };
      s2.onerror = reject;
      document.head.appendChild(s2);
    };
    s1.onerror = reject;
    document.head.appendChild(s1);
  });
}

/* ── Proctor hook ─────────────────────────────────────────────────────── */
function useProctor(active) {
  const videoRef = useRef(null);
  const mpCamRef = useRef(null);
  const mountedRef = useRef(false);
  const [status, setStatus] = useState('noface'); // noface | lookdown | ok | multiface
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [faceCount, setFaceCount] = useState(0);

  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; if (mpCamRef.current) try { mpCamRef.current.stop(); } catch {} }; }, []);

  useEffect(() => {
    if (!active) { if (mpCamRef.current) { try { mpCamRef.current.stop(); } catch {} mpCamRef.current = null; } setReady(false); return; }
    let cancelled = false;
    (async () => {
      try {
        await loadMediaPipe();
        if (cancelled) return;
        const fm = new window.FaceMesh({ locateFile: f => 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/' + f });
        fm.setOptions({ maxNumFaces: 2, refineLandmarks: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
        fm.onResults(results => {
          if (!mountedRef.current) return;
          const count = results.multiFaceLandmarks?.length || 0;
          setFaceCount(count);
          if (count > 1) { setStatus('multiface'); return; }
          let next = 'noface';
          if (count === 1) {
            const lm = results.multiFaceLandmarks[0];
            const forehead = lm[10], nose = lm[1], chin = lm[152], leftEye = lm[159], rightEye = lm[386];
            const faceH = chin.y - forehead.y;
            if (faceH > 0.15 && forehead.y > 0.05 && chin.y < 0.92) {
              const ratio = (nose.y - forehead.y) / faceH;
              const eyeRel = ((leftEye.y + rightEye.y) / 2 - forehead.y) / faceH;
              if (ratio > 0.42 && eyeRel > 0.25 && eyeRel < 0.62) next = 'ok';
              else next = 'lookdown';
            } else if (faceH > 0.05) next = 'lookdown';
          }
          setStatus(next);
        });
        const cam = new window.Camera(videoRef.current, {
          onFrame: async () => { if (videoRef.current) await fm.send({ image: videoRef.current }); },
          width: 640, height: 480,
        });
        mpCamRef.current = cam;
        await cam.start();
        if (mountedRef.current) setReady(true);
      } catch { if (mountedRef.current) setError('Camera unavailable'); }
    })();
    return () => { cancelled = true; if (mpCamRef.current) { try { mpCamRef.current.stop(); } catch {} mpCamRef.current = null; } };
  }, [active]);

  return { videoRef, status, ready, error, faceCount };
}

/* ── Toast system ─────────────────────────────────────────────────────── */
function useToast() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type = 'warn') => {
    const id = Date.now() + Math.random();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4500);
  }, []);
  return { toasts, add };
}

function ToastContainer({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div className="iv-toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`iv-toast iv-toast-${t.type}`}>
          <IconAlertTriangle size={14} />
          {t.msg}
        </div>
      ))}
    </div>
  );
}

/* ── Proctor overlay (during interview) ──────────────────────────────── */
function ProctorOverlay({ active, onTerminate, addViolation, warnCount, setWarnCount }) {
  const { videoRef, status, ready, error, faceCount } = useProctor(active);
  const [collapsed, setCollapsed] = useState(false);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMsg, setAlertMsg] = useState('');
  const alertTimerRef = useRef(null);
  const multiFaceDebounce = useRef(null);
  const prevStatus = useRef(status);

  useEffect(() => {
    const isViol = status === 'lookdown' || status === 'multiface';
    const wasViol = prevStatus.current === 'lookdown' || prevStatus.current === 'multiface';

    if (isViol && !wasViol) {
      if (status === 'multiface') {
        if (!multiFaceDebounce.current) {
          multiFaceDebounce.current = setTimeout(() => { multiFaceDebounce.current = null; }, 5000);
          const msg = `Multiple faces detected (${faceCount})! Only you should be visible.`;
          addViolation?.('multiple_faces');
          setWarnCount(prev => {
            const next = prev + 1;
            if (next >= MAX_WARNINGS) setTimeout(() => onTerminate?.(), 1800);
            return next;
          });
          fireAlert(msg);
        }
      } else {
        const msg = 'Please look straight at the screen to continue.';
        addViolation?.('look_away');
        setWarnCount(prev => {
          const next = prev + 1;
          if (next >= MAX_WARNINGS) setTimeout(() => onTerminate?.(), 1800);
          return next;
        });
        fireAlert(msg);
      }
    }
    if (status === 'ok') { clearTimeout(alertTimerRef.current); setAlertVisible(false); }
    prevStatus.current = status;
  }, [status]);

  const fireAlert = (msg) => {
    setAlertMsg(msg);
    setAlertVisible(true);
    clearTimeout(alertTimerRef.current);
    alertTimerRef.current = setTimeout(() => setAlertVisible(false), 4000);
  };

  useEffect(() => () => {
    clearTimeout(alertTimerRef.current);
    clearTimeout(multiFaceDebounce.current);
  }, []);
  if (!active) return null;

  const remaining = MAX_WARNINGS - warnCount;
  const dotColor = !ready ? 'var(--muted)' : status === 'ok' ? 'var(--green)' : status === 'multiface' ? 'var(--red)' : status === 'lookdown' ? 'var(--yellow)' : 'var(--red)';
  const dotLabel = !ready ? 'Loading...' : error ? 'Camera error' : status === 'ok' ? 'Looking straight' : status === 'multiface' ? `${faceCount} faces detected` : status === 'lookdown' ? 'Look at screen' : 'No face detected';

  return (
    <>
      <div className="iv-proctor-alert">
        <div className="iv-proctor-alert-inner" style={{
          background: warnCount >= MAX_WARNINGS ? 'var(--red)' : status === 'multiface' ? 'var(--red)' : 'var(--yellow)',
          transform: alertVisible ? 'translateY(0)' : 'translateY(-110%)',
        }}>
          <IconAlertTriangle size={16} />
          {warnCount >= MAX_WARNINGS
            ? 'Too many violations — terminating interview...'
            : `${alertMsg} (Warning ${warnCount}/${MAX_WARNINGS})`}
        </div>
      </div>

      <div className="iv-proctor-widget">
        {collapsed ? (
          <button className="iv-proctor-collapsed" onClick={() => setCollapsed(false)}>
            <span className="iv-proctor-dot" style={{ background: dotColor, boxShadow: `0 0 6px ${dotColor}` }} />
            Proctor
            {warnCount > 0 && <span className="iv-proctor-warn-pill" style={{ background: warnCount >= MAX_WARNINGS ? 'rgba(239,68,68,0.15)' : 'rgba(251,191,36,0.15)', color: warnCount >= MAX_WARNINGS ? 'var(--red)' : 'var(--yellow)' }}>{warnCount}/{MAX_WARNINGS}</span>}
          </button>
        ) : (
          <div className="iv-proctor-expanded" style={{ borderColor: status === 'multiface' ? 'rgba(239,68,68,0.3)' : status === 'lookdown' ? 'rgba(251,191,36,0.3)' : status === 'ok' ? 'rgba(34,197,94,0.2)' : 'var(--surface2)' }}>
            <div className="iv-proctor-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <span className="iv-proctor-dot" style={{ background: dotColor, boxShadow: `0 0 6px ${dotColor}` }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--muted)' }}>Proctor</span>
                {warnCount > 0 && <span className="iv-proctor-warn-pill" style={{ background: remaining <= 1 ? 'rgba(239,68,68,0.12)' : 'rgba(251,191,36,0.12)', color: remaining <= 1 ? 'var(--red)' : 'var(--yellow)', border: `1px solid ${remaining <= 1 ? 'rgba(239,68,68,0.25)' : 'rgba(251,191,36,0.25)'}` }}>{warnCount}/{MAX_WARNINGS}</span>}
              </div>
              <button onClick={() => setCollapsed(true)} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: '0 2px' }}><IconMinus size={14} /></button>
            </div>
            <div className="iv-proctor-video-wrap">
              <video ref={videoRef} autoPlay muted playsInline className="iv-proctor-video" style={{ opacity: ready ? 1 : 0 }} />
              {ready && status !== 'ok' && <div style={{ position: 'absolute', inset: 0, background: status === 'multiface' ? 'rgba(239,68,68,0.15)' : status === 'lookdown' ? 'rgba(251,191,36,0.08)' : 'rgba(17,19,24,0.4)', transition: 'background 0.3s' }} />}
              {ready && status === 'multiface' && (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--red)', background: 'rgba(0,0,0,0.75)', padding: '3px 7px', borderRadius: 5 }}>{faceCount} faces</span>
                </div>
              )}
              {!ready && !error && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Starting camera...</span></div>}
              {error && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ fontSize: '0.72rem', color: 'var(--red)' }}>Camera unavailable</span></div>}
            </div>
            <div className="iv-proctor-statusbar" style={{ background: (status === 'lookdown' || status === 'multiface') ? 'rgba(251,191,36,0.06)' : 'transparent' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: dotColor }}>{(status === 'lookdown' || status === 'multiface') && <IconAlertTriangle size={10} style={{ marginRight: 4 }} />}{dotLabel}</span>
              {warnCount > 0 && remaining > 0 && <span style={{ fontSize: '0.68rem', color: remaining <= 2 ? 'var(--red)' : 'var(--muted)' }}>{remaining} left</span>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/* ── Waveform ─────────────────────────────────────────────────────────── */
function Waveform({ active, color = 'var(--purple)', bars = 20 }) {
  const [h, setH] = useState(Array(bars).fill(4));
  useEffect(() => {
    if (!active) { setH(Array(bars).fill(4)); return; }
    const iv = setInterval(() => setH(Array(bars).fill(0).map(() => 4 + Math.random() * 26)), 80);
    return () => clearInterval(iv);
  }, [active, bars]);
  return (
    <div className="iv-waveform">
      {h.map((v, i) => <div key={i} className="iv-wave-bar" style={{ background: color, height: v, opacity: active ? 0.65 + (i % 3) * 0.12 : 0.12 }} />)}
    </div>
  );
}

/* ── Main AIInterview component ───────────────────────────────────────── */
export default function AIInterview({ onComplete, onSkip }) {
  const [phase, setPhase] = useState('intro');
  const [name, setName] = useState('');
  const [domain, setDomain] = useState(null);
  const [question, setQuestion] = useState(null);
  const [answer, setAnswer] = useState('');
  const [liveTranscript, setLive] = useState('');
  const [evaluation, setEval] = useState(null);
  const [loading, setLoading] = useState(false);
  const [aiSpeaking, setAiSpeak] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [userTalking, setTalking] = useState(false);
  const [silenceSec, setSilSec] = useState(null);
  const [qSlot, setQSlot] = useState(1);
  const [usedFollowUp, setUsedFollowUp] = useState(false);
  const [results, setResults] = useState([]);
  const [history, setHistory] = useState([]);
  const [statusMsg, setStatus] = useState('');

  const { toasts, add: addToast } = useToast();
  const [violations, setViolations] = useState([]);
  const [warnCount, setWarnCount] = useState(0);

  const recognitionRef = useRef(null);
  const silTimerRef = useRef(null);
  const silCountRef = useRef(null);
  const ansRef = useRef('');
  const submittingRef = useRef(false);
  const micActiveRef = useRef(false);
  const doSubmitRef = useRef(null);
  const advanceRef = useRef(null);
  const ttsKeepAliveRef = useRef(null);
  const focusViolationRef = useRef(0);
  const terminateRef = useRef(null);

  ansRef.current = answer;
  micActiveRef.current = micOn;

  /* ── Violation tracking ──────────────────────────────────────────── */
  const addViolation = useCallback((type) => {
    setViolations(prev => [...prev, { type, time: Date.now() }]);
    const MSGS = {
      look_away: 'Look at the screen!',
      multiple_faces: 'Multiple faces detected!',
      keyboard_cheat: 'Keyboard shortcut blocked!',
      tab_switch: 'Tab switch detected!',
      fullscreen_exit: 'Fullscreen is mandatory! Re-entering fullscreen...',
    };
    addToast(MSGS[type] || 'Violation detected', type === 'fullscreen_exit' || type === 'tab_switch' ? 'error' : 'warn');
  }, [addToast]);

  const addFocusViolation = useCallback((type) => {
    addViolation(type);
    focusViolationRef.current += 1;
    const count = focusViolationRef.current;
    if (count >= MAX_FOCUS_VIOLATIONS) {
      addToast(`${MAX_FOCUS_VIOLATIONS} focus violations — interview terminated!`, 'error');
      setTimeout(() => terminateRef.current?.(), 500);
    } else {
      addToast(`Warning ${count}/${MAX_FOCUS_VIOLATIONS} — interview will be terminated at ${MAX_FOCUS_VIOLATIONS}`, 'error');
    }
  }, [addViolation, addToast]);

  /* ── Anti-cheat listeners (active only during interview) ─────────── */
  useEffect(() => {
    if (phase !== 'interview') return;
    const onKey = (e) => {
      const ctrl = e.ctrlKey || e.metaKey;
      const blocked =
        (ctrl && ['c', 'v', 'a'].includes(e.key.toLowerCase())) ||
        (ctrl && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase())) ||
        (ctrl && e.key === 'Tab') ||
        (e.altKey && e.key === 'Tab') ||
        e.key === 'F12';
      if (blocked) {
        e.preventDefault();
        addViolation('keyboard_cheat');
      }
    };
    const onContext = (e) => { e.preventDefault(); addViolation('keyboard_cheat'); };
    const onBlur = () => addFocusViolation('tab_switch');
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        addFocusViolation('fullscreen_exit');
        // Re-enter fullscreen after a short delay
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
  }, [phase, addViolation, addFocusViolation]);

  /* ── TTS ──────────────────────────────────────────────────────────── */
  const speak = useCallback((text, onDone) => {
    if (!window.speechSynthesis) { onDone?.(); return; }
    window.speechSynthesis.cancel();
    clearInterval(ttsKeepAliveRef.current);

    const doSpeak = () => {
      setAiSpeak(true);
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.0; u.pitch = 1.0; u.volume = 1;

      const pickVoice = () => {
        const vs = window.speechSynthesis.getVoices();
        if (!vs.length) return;
        // Priority: natural-sounding English voices across all browsers
        const preferred = [
          'Google UK English Female', 'Google US English', 'Microsoft Zira',
          'Samantha', 'Karen', 'Daniel', 'Moira', 'Fiona', 'Tessa',
        ];
        let v = null;
        for (const name of preferred) {
          v = vs.find(x => x.name.includes(name));
          if (v) break;
        }
        // Fallback: any English voice, prefer non-local (higher quality)
        if (!v) v = vs.find(x => x.lang.startsWith('en') && !x.localService);
        if (!v) v = vs.find(x => x.lang.startsWith('en'));
        if (!v) v = vs[0];
        if (v) u.voice = v;
      };

      const voices = window.speechSynthesis.getVoices();
      if (voices.length) {
        pickVoice();
      } else {
        // Voices not loaded yet — wait for them
        const onVoicesChanged = () => {
          pickVoice();
          window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
        };
        window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
      }

      const cleanup = () => {
        clearInterval(ttsKeepAliveRef.current);
        setAiSpeak(false);
        onDone?.();
      };
      u.onend = cleanup;
      u.onerror = cleanup;

      window.speechSynthesis.speak(u);

      // Chrome/Chromium bug workaround: TTS silently stops after ~15s
      ttsKeepAliveRef.current = setInterval(() => {
        if (!window.speechSynthesis.speaking) { clearInterval(ttsKeepAliveRef.current); return; }
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }, 10000);
    };

    // Delay after cancel() — Chrome/Brave silently drop the utterance without this
    setTimeout(doSpeak, 150);
  }, []);

  const clearSilence = useCallback(() => {
    clearTimeout(silTimerRef.current);
    clearInterval(silCountRef.current);
    setSilSec(null);
  }, []);

  const hardStopMic = useCallback(() => {
    clearSilence();
    micActiveRef.current = false;
    setMicOn(false); setTalking(false); setLive('');
    try { recognitionRef.current?.stop(); recognitionRef.current = null; } catch {}
  }, [clearSilence]);

  const handleProctorTerminate = useCallback(() => {
    window.speechSynthesis?.cancel();
    clearInterval(ttsKeepAliveRef.current);
    hardStopMic();
    setPhase('result');
  }, [hardStopMic]);

  // Wire up terminateRef so anti-cheat can trigger termination
  terminateRef.current = handleProctorTerminate;

  const armSilence = useCallback(() => {
    clearSilence();
    silTimerRef.current = setTimeout(() => {
      let c = 3; setSilSec(c);
      silCountRef.current = setInterval(() => {
        c -= 1; setSilSec(c);
        if (c <= 0) {
          clearInterval(silCountRef.current); setSilSec(null);
          if (ansRef.current.trim() && !submittingRef.current) {
            hardStopMic();
            doSubmitRef.current?.(ansRef.current.trim());
          }
        }
      }, 1000);
    }, SILENCE_MS);
  }, [clearSilence, hardStopMic]);


  const startMic = useCallback(async () => {
    if (micActiveRef.current || submittingRef.current) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setStatus('Speech recognition is not supported in this browser. Please use Chrome or Edge, or type your answer below.');
      return;
    }

    // Request mic permission upfront so the browser shows the permission prompt
    // before SpeechRecognition tries to use it. Release stream immediately — 
    // SpeechRecognition manages its own audio stream internally.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop all tracks immediately — we only needed the permission grant
      stream.getTracks().forEach(t => t.stop());
    } catch {
      setStatus('Microphone access denied. Please allow mic access in your browser settings and try again.');
      return;
    }

    setAnswer(''); setLive(''); setStatus('');
    const recognition = new SR();
    recognition.lang = 'en-US'; recognition.continuous = true; recognition.interimResults = true; recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    recognition.onstart = () => { setMicOn(true); micActiveRef.current = true; armSilence(); };
    recognition.onresult = (event) => {
      let interim = '', finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += t + ' '; else interim += t;
      }
      if (finalText) { setAnswer(prev => (prev + ' ' + finalText).trim()); setLive(''); armSilence(); }
      if (interim) { setLive(interim); setTalking(true); armSilence(); setTimeout(() => setTalking(false), 800); }
    };
    recognition.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      if (e.error === 'not-allowed') {
        setStatus('Microphone access denied. Please allow mic permissions in browser settings.');
      } else if (e.error === 'service-not-allowed' || e.error === 'language-not-supported') {
        setStatus('Speech recognition is blocked by this browser. Please use Chrome or type your answer below.');
      } else {
        setStatus(`Mic error: ${e.error}. You can type your answer below.`);
      }
      hardStopMic();
    };
    recognition.onend = () => {
      if (micActiveRef.current && !submittingRef.current) {
        setTimeout(() => {
          if (micActiveRef.current && !submittingRef.current) {
            try { recognitionRef.current?.start(); } catch {}
          }
        }, 100);
      } else {
        setMicOn(false); micActiveRef.current = false; setTalking(false); setLive('');
      }
    };
    try { recognition.start(); } catch (err) {
      setStatus('Could not start speech recognition. Please type your answer below.');
    }
  }, [armSilence, hardStopMic]);

  const toggleMic = useCallback(() => { if (micOn) hardStopMic(); else startMic(); }, [micOn, hardStopMic, startMic]);

  useEffect(() => () => {
    hardStopMic();
    window.speechSynthesis?.cancel();
    clearInterval(ttsKeepAliveRef.current);
  }, [hardStopMic]);

  /* ── API calls ───────────────────────────────────────────────────── */
  const generateQuestion = useCallback(async (dom, prevHistory, followUpText = null) => {
    setLoading(true); setEval(null); setAnswer(''); setLive('');
    submittingRef.current = false; hardStopMic();
    // Don't call speechSynthesis.cancel() here — speak() handles it with proper delay
    clearInterval(ttsKeepAliveRef.current);
    if (followUpText) {
      setQuestion({ question: followUpText, topic: 'Follow-up', key_concepts: [] });
      setHistory(h => [...h, followUpText]);
      setLoading(false); speak(followUpText, () => startMic()); return;
    }
    try {
      const { data } = await interviewApi.generateQuestion({ domain: dom, difficulty: 'medium', topic: '', previous_questions: prevHistory });
      setQuestion(data); setHistory(h => [...h, data.question]);
      setLoading(false); speak(data.question, () => startMic());
    } catch { setLoading(false); setStatus('Backend error — is it running on :8000?'); }
  }, [speak, startMic, hardStopMic]);

  const doSubmit = useCallback(async (finalAnswer) => {
    if (submittingRef.current) return;
    submittingRef.current = true; hardStopMic(); setLoading(true); setStatus('');
    try {
      const { data } = await interviewApi.evaluateAnswer({ question: question?.question, answer: finalAnswer, domain, difficulty: 'medium', attempt_number: 1 });
      setResults(prev => [...prev, { question: question?.question, answer: finalAnswer, score: data.score, topic: question?.topic, feedback: data.feedback, isFollowUp: question?.topic === 'Follow-up' }]);
      setEval(data); setLoading(false);
      speak(data.feedback, () => setTimeout(() => advanceRef.current?.(data), 700));
    } catch { setStatus('Evaluation error. Try again.'); submittingRef.current = false; setLoading(false); }
  }, [question, domain, speak, hardStopMic]);

  doSubmitRef.current = doSubmit;

  const manualSubmit = () => {
    const a = (ansRef.current + ' ' + liveTranscript).trim();
    if (!a) { setStatus('Say or type something first.'); return; }
    clearSilence(); hardStopMic(); doSubmit(a);
  };

  const advance = useCallback((evalData) => {
    setEval(null); submittingRef.current = false;
    const canFollowUp = (evalData.next_action === 'clarify' || evalData.next_action === 'simplify') && evalData.follow_up_question && !usedFollowUp;
    setQSlot(prev => {
      const next = prev + 1;
      if (next > TOTAL_QUESTIONS) { setPhase('result'); return prev; }
      if (canFollowUp) { setUsedFollowUp(true); setHistory(h => { generateQuestion(domain, h, evalData.follow_up_question); return h; }); }
      else { setUsedFollowUp(false); setHistory(h => { generateQuestion(domain, h, null); return h; }); }
      return next;
    });
  }, [domain, generateQuestion, usedFollowUp]);

  advanceRef.current = advance;
  const manualNext = () => evaluation && advance(evaluation);

  const avgScore = results.length
    ? Math.round(results.reduce((s, r) => s + r.score, 0) / results.length * 10) / 10 : 0;

  const proctorActive = phase === 'interview';

  /* ── INTRO ───────────────────────────────────────────────────────── */
  if (phase === 'intro') return (
    <div className="interview-root">
      <div className="interview-shell">
        <div className="interview-shell-inner fade-in">
          <div className="iv-logo"><span className="iv-logo-dot" /> InterviewAI</div>
          <h1 className="iv-h1">Oral Technical<br /><span className="iv-accent">Interview</span></h1>
          <p className="iv-sub">Adaptive spoken questions — no writing, no coding.<br />Just clear verbal answers, like a real interview.</p>
          <input className="iv-name-input" placeholder="Your name" value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && name.trim() && setPhase('setup')} />
          <div className="proctor-btn-row" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary" disabled={!name.trim()} onClick={() => setPhase('setup')}>Continue</button>
            {onSkip && <button className="btn btn-secondary" onClick={() => onSkip({ skipped: true, score: 0, results: [] })}>Skip Interview</button>}
          </div>
        </div>
      </div>
    </div>
  );

  /* ── SETUP (domain select) ───────────────────────────────────────── */
  if (phase === 'setup') return (
    <div className="interview-root">
      <div className="interview-shell">
        <div className="interview-shell-inner fade-in">
          <div className="iv-logo"><span className="iv-logo-dot" /> InterviewAI</div>
          <h1 className="iv-h1" style={{ fontSize: 'clamp(20px, 4vw, 28px)', marginBottom: 8 }}>Hi {name}!</h1>
          <p className="iv-sub" style={{ marginBottom: 28 }}>
            Choose a domain. <strong style={{ color: 'var(--text)' }}>{TOTAL_QUESTIONS} questions</strong> — adaptive and fully oral.
          </p>
          <div className="iv-domain-list">
            {DOMAINS.map(d => (
              <div key={d.id} className={`iv-domain-opt${domain === d.id ? ' selected' : ''}`} onClick={() => setDomain(d.id)}>
                <div style={{ flex: 1 }}>
                  <div className="iv-domain-label">{d.label}</div>
                  <div className="iv-domain-sub">{d.sub}</div>
                </div>
                <div className="iv-radio">{domain === d.id && <div className="iv-radio-inner" />}</div>
              </div>
            ))}
          </div>
          <div className="proctor-btn-row" style={{ justifyContent: 'center', marginTop: 28 }}>
            <button className="btn btn-primary" disabled={!domain}
              onClick={() => {
                setPhase('interview');
                const el = document.documentElement;
                if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
                else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
                generateQuestion(domain, []);
              }}>
              Start Interview <IconArrowRight size={16} />
            </button>
            {onSkip && <button className="btn btn-secondary" onClick={() => onSkip({ skipped: true, score: 0, results: [] })}>Skip</button>}
          </div>
        </div>
      </div>
    </div>
  );

  /* ── RESULT ──────────────────────────────────────────────────────── */
  if (phase === 'result') {
    const terminated = results.length < TOTAL_QUESTIONS;
    const grade = avgScore >= 8 ? 'Excellent' : avgScore >= 6 ? 'Good' : avgScore >= 4 ? 'Fair' : 'Needs Practice';
    const gc = avgScore >= 8 ? 'var(--green)' : avgScore >= 6 ? 'var(--purple)' : avgScore >= 4 ? 'var(--yellow)' : 'var(--red)';
    const interviewResults = { name, domain, avgScore, grade, results, terminated, totalQuestions: TOTAL_QUESTIONS, violations };

    return (
      <div className="iv-result fade-in">
        <div className="iv-result-inner">
          <div className="iv-logo"><span className="iv-logo-dot" /> InterviewAI</div>

          {terminated && (
            <div style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '12px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
              <IconAlertTriangle size={20} color="var(--red)" />
              <div>
                <div style={{ fontWeight: 700, color: 'var(--red)', fontSize: '0.85rem', marginBottom: 2 }}>Interview Terminated — Proctoring Violation</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)', lineHeight: 1.5 }}>
                  You looked away too many times. Score is based on {results.length} answered question{results.length !== 1 ? 's' : ''}.
                </div>
              </div>
            </div>
          )}

          <div className="iv-result-center">
            <h2 className="iv-result-h2">{terminated ? `Interview Ended, ${name}` : `Well done, ${name}!`}</h2>
            <p className="iv-result-domain">{DOMAINS.find(d => d.id === domain)?.label} · {results.length} question{results.length !== 1 ? 's' : ''} answered</p>
            {results.length > 0 ? (
              <div className="iv-grade-pill" style={{ background: `color-mix(in srgb, ${gc} 8%, transparent)`, border: `1px solid color-mix(in srgb, ${gc} 20%, transparent)` }}>
                <span className="iv-grade-score" style={{ color: gc }}>{avgScore}</span>
                <div style={{ textAlign: 'left' }}>
                  <div className="iv-grade-label" style={{ color: gc }}>{grade}</div>
                  <div className="iv-grade-sub">Average score</div>
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>No questions were completed.</p>
            )}
          </div>

          <div className="iv-result-list">
            {results.map((r, i) => (
              <div key={i} className="iv-result-item">
                <div className="iv-result-item-label" style={{ color: r.isFollowUp ? 'var(--purple)' : 'var(--muted)' }}>
                  {r.isFollowUp ? 'Follow-up' : `Q${i + 1}`} · {r.topic}
                </div>
                <div className="iv-result-item-q">{r.question}</div>
                <div className="iv-result-item-fb">{r.feedback}</div>
              </div>
            ))}
          </div>

          {violations.length > 0 && (
            <div className="iv-violation-log">
              <div className="iv-violation-log-title">Violation Log</div>
              <div className="iv-violation-log-list">
                {violations.map((v, i) => (
                  <div key={i} className="iv-violation-log-item">
                    <span className="iv-violation-type">{v.type.replace(/_/g, ' ').toUpperCase()}</span>
                    <span className="iv-violation-time">{new Date(v.time).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="iv-result-btns">
            <button className="btn btn-primary" style={{ flex: 1 }}
              onClick={() => {
                onComplete?.(interviewResults);
              }}>
              Continue to Coding <IconArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── INTERVIEW ───────────────────────────────────────────────────── */
  const isFollowUpQ = question?.topic === 'Follow-up';
  const displayAnswer = answer + (liveTranscript ? (answer ? ' ' : '') + liveTranscript : '');
  const canToggleMic = !aiSpeaking && !loading && !evaluation;

  return (
    <div className="interview-root">
      <ProctorOverlay active={proctorActive} onTerminate={handleProctorTerminate} addViolation={addViolation} warnCount={warnCount} setWarnCount={setWarnCount} />
      <ToastContainer toasts={toasts} />

      <div className="iv-header">
        <div className="iv-header-left">
          <span className="iv-logo-dot" />
          <span style={{ fontWeight: 600 }}>InterviewAI</span>
          <span style={{ color: 'var(--surface3)', margin: '0 4px' }}>·</span>
          <span>{name}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {violations.length > 0 && (
            <div className="iv-violations-badge">
              <IconShieldOff size={12} />
              <span>Violations: {violations.length}</span>
            </div>
          )}
          <div className="iv-progress-bar">
            {Array.from({ length: TOTAL_QUESTIONS }).map((_, i) => (
              <div key={i} className="iv-progress-seg" style={{
                background: i < results.length ? 'var(--purple)' : i === qSlot - 1 ? 'rgba(99,102,241,0.15)' : 'var(--surface2)',
              }} />
            ))}
          </div>
        </div>
      </div>

      <div className="iv-body">
        {/* Question card */}
        <div className="iv-question-card">
          <div className="iv-ai-row">
            <div className={`iv-ai-avatar${aiSpeaking ? ' speaking' : ''}`}>AI</div>
            <div>
              <div className="iv-ai-name">AI Interviewer</div>
              <div className="iv-ai-status" style={{ color: aiSpeaking ? 'var(--purple)' : loading ? 'var(--yellow)' : 'var(--muted)' }}>
                {loading ? 'thinking...' : aiSpeaking ? 'speaking...' : micOn ? 'listening to you' : '—'}
              </div>
            </div>
            {isFollowUpQ && <span className="iv-followup-badge">follow-up</span>}
            <div style={{ marginLeft: 'auto' }}><Waveform active={aiSpeaking} color="var(--purple)" /></div>
          </div>
          {loading && !question ? (
            <div className="iv-dots"><span className="iv-dot" /><span className="iv-dot" /><span className="iv-dot" /><span style={{ color: 'var(--muted)', fontSize: '0.88rem', marginLeft: 6 }}>Preparing question...</span></div>
          ) : (
            <p className="iv-question-text">{question?.question}</p>
          )}
        </div>

        {/* Answer card */}
        <div className={`iv-answer-card${micOn ? ' mic-on' : ''}`}>
          {!evaluation ? (
            <>
              <div className="iv-mic-row">
                <button className={`iv-mic-btn${micOn ? (userTalking ? ' talking' : ' active') : ''}`}
                  onClick={canToggleMic ? toggleMic : undefined} disabled={!canToggleMic}>
                  {micOn && <div className="iv-mic-pulse" style={{ borderColor: userTalking ? 'var(--green)' : 'var(--purple)' }} />}
                  {loading || aiSpeaking ? <IconLoader2 size={16} className="spin-icon" /> : micOn ? <IconMicrophone size={16} /> : <IconMicrophoneOff size={16} />}
                </button>
                <div style={{ flex: 1 }}>
                  {aiSpeaking ? <div className="iv-mic-info">AI is speaking — mic opens after...</div>
                    : micOn ? (
                      <div>
                        <div className="iv-mic-info"><span className={userTalking ? 'talking' : 'active'}>{userTalking ? 'Capturing speech...' : 'Listening — speak clearly'}</span></div>
                        {silenceSec !== null && <div className="iv-silence-warn">Submitting in {silenceSec}s... keep talking to cancel</div>}
                      </div>
                    ) : loading ? <div className="iv-mic-info">Processing...</div>
                      : <div className="iv-mic-info">{canToggleMic ? 'Click mic to start, or type below' : 'Mic opens automatically after the question'}</div>
                  }
                </div>
                <Waveform active={micOn && userTalking} color="var(--green)" bars={14} />
              </div>
              {displayAnswer && (
                <div className="iv-transcript-box">
                  {answer && <span className="final">{answer}</span>}
                  {liveTranscript && <span className="interim">{answer ? ' ' : ''}{liveTranscript}</span>}
                </div>
              )}
              <textarea className="iv-answer-textarea" value={answer}
                onChange={e => setAnswer(e.target.value)}
                placeholder="Type your answer here, or use the mic above..." />
              {statusMsg && <div className="iv-status-msg">{statusMsg}</div>}
            </>
          ) : (
            <div className="iv-feedback-section">
              <div className="iv-feedback-label">Feedback</div>
              <p className="iv-feedback-text">{evaluation.feedback}</p>
            </div>
          )}
        </div>

        {!evaluation && !loading && !aiSpeaking && displayAnswer.trim() && (
          <button className="btn btn-primary" style={{ minWidth: 200 }} onClick={manualSubmit}>
            <IconSend size={16} /> Submit Answer
          </button>
        )}
        {evaluation && (
          <button className="btn btn-primary" style={{ minWidth: 200 }} onClick={manualNext}>
            {qSlot >= TOTAL_QUESTIONS ? 'See Results' : 'Continue'} <IconArrowRight size={16} />
          </button>
        )}
        {onSkip && (
          <button className="btn btn-secondary" onClick={() => {
            window.speechSynthesis?.cancel();
            clearInterval(ttsKeepAliveRef.current);
            hardStopMic();
            onSkip({ skipped: true, score: avgScore || 0, results, violations });
          }}>
            <IconPlayerSkipForward size={16} /> Skip Interview
          </button>
        )}
      </div>
    </div>
  );
}
