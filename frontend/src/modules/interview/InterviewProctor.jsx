import { useState, useEffect, useRef, useCallback } from 'react';

const HOLD_MS = 3000;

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

export default function InterviewProctor({ onComplete }) {
  const videoRef = useRef(null);
  const holdRef = useRef(0);
  const lastTRef = useRef(null);
  const mpCamRef = useRef(null);
  const doneRef = useRef(false);

  const [screen, setScreen] = useState('welcome');
  const [camReady, setCamReady] = useState(false);
  const [mpReady, setMpReady] = useState(false);
  const [status, setStatus] = useState('noface');
  const [progress, setProgress] = useState(0);
  const [camError, setCamError] = useState('');

  const startMP = useCallback(async () => {
    try {
      await loadMediaPipe();
      const fm = new window.FaceMesh({
        locateFile: (f) => 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/' + f,
      });
      fm.setOptions({ maxNumFaces: 2, refineLandmarks: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });

      fm.onResults((results) => {
        if (doneRef.current) return;
        const now = Date.now();
        const delta = lastTRef.current ? now - lastTRef.current : 16;
        lastTRef.current = now;

        let nextStatus = 'noface';
        const faceCount = results.multiFaceLandmarks?.length || 0;
        if (faceCount > 1) {
          nextStatus = 'multiface';
        } else if (faceCount === 1) {
          const lm = results.multiFaceLandmarks[0];
          const forehead = lm[10], nose = lm[1], chin = lm[152], leftEye = lm[159], rightEye = lm[386];
          const faceH = chin.y - forehead.y;
          const large = faceH > 0.15;
          const fhVisible = forehead.y > 0.05;
          const chinVisible = chin.y < 0.92;
          const ratio = faceH > 0 ? (nose.y - forehead.y) / faceH : 0;
          const upright = ratio > 0.42;
          const eyeAvgY = (leftEye.y + rightEye.y) / 2;
          const eyeRel = faceH > 0 ? (eyeAvgY - forehead.y) / faceH : 1;
          const eyesOk = eyeRel > 0.25 && eyeRel < 0.62;
          if (large && fhVisible && chinVisible && upright && eyesOk) nextStatus = 'ok';
          else if (faceH > 0.05) nextStatus = 'lookdown';
        }
        setStatus(nextStatus);

        if (nextStatus === 'ok') holdRef.current = Math.min(HOLD_MS, holdRef.current + delta);
        else holdRef.current = Math.max(0, holdRef.current - delta * (nextStatus === 'lookdown' ? 2.5 : 1.5));

        setProgress(Math.round((holdRef.current / HOLD_MS) * 100));
        if (holdRef.current >= HOLD_MS && !doneRef.current) {
          doneRef.current = true;
          if (mpCamRef.current) mpCamRef.current.stop();
          setTimeout(() => setScreen('done'), 400);
        }
      });

      const cam = new window.Camera(videoRef.current, {
        onFrame: async () => { await fm.send({ image: videoRef.current }); },
        width: 1280, height: 720,
      });
      mpCamRef.current = cam;
      await cam.start();
      setCamReady(true);
      setMpReady(true);
    } catch {
      setCamError('Could not load face detection. Check internet and reload.');
    }
  }, []);

  useEffect(() => {
    return () => { if (mpCamRef.current) mpCamRef.current.stop(); };
  }, []);

  const handleBegin = () => { setScreen('setup'); startMP(); };

  const RX = 148, RY = 190;
  const CIRC = Math.PI * (3 * (RX + RY) - Math.sqrt((3 * RX + RY) * (RX + 3 * RY)));
  const ringColor = status === 'ok' && progress > 0
    ? progress < 50 ? 'var(--blue)' : progress < 85 ? 'var(--green)' : '#10b981'
    : 'var(--surface3)';

  const pillInfo = {
    noface: { msg: !camReady ? 'Starting camera...' : 'Place your face inside the oval', color: 'var(--blue)' },
    lookdown: { msg: 'Look straight at the screen', color: 'var(--yellow)' },
    multiface: { msg: 'Only you should be visible', color: 'var(--red)' },
    ok: { msg: progress >= 100 ? 'Verified!' : 'Perfect, hold still...', color: 'var(--green)' },
  }[status] || { msg: '...', color: 'var(--muted)' };

  return (
    <div className="proctor-root">
      {screen === 'welcome' && (
        <div className="proctor-center">
          <div className="proctor-card fade-in">
            <h1 className="proctor-h1">Camera Verification</h1>
            <p className="proctor-desc">
              Before your interview starts we verify your identity. Place your face in the oval
              and look straight at the screen — hold for 3 seconds.
            </p>
            <ul className="proctor-list">
              <li>Sit in a well-lit space facing a light source</li>
              <li>Keep your face centred and upright in the oval</li>
              <li>Hold completely still for 3 seconds</li>
            </ul>
            <div className="proctor-btn-row">
              <button className="btn btn-primary" onClick={handleBegin}>Allow Camera and Continue</button>
            </div>
          </div>
        </div>
      )}

      {screen === 'setup' && (
        <div className="proctor-page">
          <div className="proctor-layout">
            <div className="proctor-panel fade-in">
              <h2 className="proctor-h2">Position your face</h2>
              <p className="proctor-subdesc">
                Look straight at the camera with your face upright and fully visible inside the oval. Hold still for 3 seconds.
              </p>

              <div className="proctor-checks">
                <CheckRow label="Camera active" state={camReady ? 'ok' : 'spin'} />
                <CheckRow label="Face detected" state={camReady && status !== 'noface' ? 'ok' : camReady ? 'spin' : 'idle'} />
                <CheckRow label="Looking straight" state={status === 'ok' ? 'ok' : (status === 'lookdown' || status === 'multiface') ? 'warn' : 'idle'} warnLabel={status === 'multiface' ? 'Only you should be visible' : 'Look straight at screen'} />
                <CheckRow label="Hold steady 3s" state={progress >= 100 ? 'ok' : status === 'ok' && progress > 0 ? 'spin' : 'idle'}
                  sub={status === 'ok' && progress > 0 && progress < 100 ? (holdRef.current / 1000).toFixed(1) + 's / 3.0s' : null} />
              </div>

              <div className="proctor-status" style={{ color: pillInfo.color, borderColor: pillInfo.color }}>
                {!mpReady && !camError ? 'Loading face detection...' : pillInfo.msg}
              </div>
              {camError && <div className="proctor-error">{camError}</div>}
            </div>

            <div className="proctor-cam-wrap fade-in">
              <div className="proctor-oval">
                <video ref={videoRef} className="proctor-video" autoPlay muted playsInline />
                {camReady && status !== 'ok' && <div className="proctor-veil" />}
              </div>
              <svg width={320} height={400} viewBox="0 0 320 400" className="proctor-svg">
                <ellipse cx={160} cy={200} rx={RX} ry={RY} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={1.5} strokeDasharray="5 4" />
                <ellipse cx={160} cy={200} rx={RX} ry={RY} fill="none" stroke={ringColor} strokeWidth={3.5} strokeLinecap="round"
                  strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress / 100)}
                  transform="rotate(-90 160 200)" style={{ transition: 'stroke-dashoffset 0.15s linear, stroke 0.4s' }} />
                {progress > 3 && progress < 100 && (
                  <text x={160} y={395} textAnchor="middle" fill={ringColor} fontSize={11} fontFamily="monospace" fontWeight="bold">{progress}%</text>
                )}
              </svg>
            </div>
          </div>
        </div>
      )}

      {screen === 'done' && (
        <div className="proctor-center">
          <div className="proctor-card fade-in" style={{ textAlign: 'center' }}>
            <div className="proctor-done-circle">
              <svg width={110} height={110} viewBox="0 0 110 110">
                <circle cx={55} cy={55} r={50} fill="none" stroke="var(--green)" strokeWidth={2.5}
                  strokeDasharray="314" style={{ animation: 'ring-draw 0.85s ease forwards' }} />
              </svg>
              <span className="proctor-done-check">&#10003;</span>
            </div>
            <h1 className="proctor-h1" style={{ color: 'var(--green)' }}>Identity Verified</h1>
            <p className="proctor-desc">You are cleared to proceed. Your interview environment is ready.</p>
            <button className="btn btn-primary" onClick={onComplete}>Start Interview</button>
          </div>
        </div>
      )}
    </div>
  );
}

function CheckRow({ label, state, warnLabel, sub }) {
  const colors = {
    idle: { color: 'var(--muted)', bg: 'var(--surface1)', border: 'var(--surface2)' },
    spin: { color: 'var(--blue)', bg: 'rgba(59,130,246,0.06)', border: 'rgba(59,130,246,0.14)' },
    ok: { color: 'var(--green)', bg: 'rgba(16,185,129,0.07)', border: 'rgba(16,185,129,0.22)' },
    warn: { color: 'var(--yellow)', bg: 'rgba(251,191,36,0.07)', border: 'rgba(251,191,36,0.20)' },
  }[state] || {};

  return (
    <div className="check-row" style={{ background: colors.bg, borderColor: colors.border }}>
      <div className="check-dot" style={{
        borderColor: colors.color,
        background: state === 'ok' ? colors.color : state === 'warn' ? colors.color : 'transparent',
        color: '#fff',
      }}>
        {state === 'ok' && '\u2713'}
        {state === 'warn' && '!'}
        {state === 'spin' && <span className="spin-dot" />}
      </div>
      <div>
        <div className="check-label" style={{ color: colors.color }}>
          {state === 'warn' && warnLabel ? warnLabel : label}
        </div>
        {sub && <div className="check-sub">{sub}</div>}
      </div>
    </div>
  );
}
