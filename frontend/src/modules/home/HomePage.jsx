import { useNavigate } from 'react-router-dom';
import { IconCode, IconMessageCircle, IconMicrophone, IconChartBar, IconFileText, IconBolt, IconCpu, IconShieldLock, IconArrowRight } from '@tabler/icons-react';
import './HomePage.css';

const modules = [
  { icon: IconMicrophone, title: 'Interview Evaluation', sub: 'AI-powered oral technical interview', path: '/evaluation', color: 'var(--purple)' },
  { icon: IconCode, title: 'Coding Arena', sub: 'Solve DSA problems with AI evaluation', path: '/coding', color: 'var(--blue)' },
  { icon: IconMessageCircle, title: 'Behavioral', sub: 'Practice STAR-method answers', path: '/behavioral', color: 'var(--yellow)' },
  { icon: IconChartBar, title: 'Progress', sub: 'Track your performance over time', path: '/progress', color: 'var(--green)' },
  { icon: IconFileText, title: 'Reports', sub: 'AI-generated assessment reports', path: '/report', color: 'var(--red)' },
];

export default function HomePage() {
  const navigate = useNavigate();
  return (
    <div className="home-page">
      <div className="hero">
        <div className="hero-badge">AI-Powered Interview Platform</div>
        <h1 className="hero-title">Ace Your Next Technical Interview</h1>
        <p className="hero-sub">
          Practice oral interviews, coding problems, and behavioral questions — all scored by AI in real time.
        </p>
        <button className="btn btn-primary hero-cta" onClick={() => navigate('/evaluation')}>
          Start Evaluation <IconArrowRight size={16} />
        </button>
      </div>

      <div className="modules-grid">
        {modules.map((m) => (
          <div key={m.path} className="module-card" onClick={() => navigate(m.path)}>
            <div className="module-icon" style={{ color: m.color }}><m.icon size={22} /></div>
            <div className="module-info">
              <div className="module-title">{m.title}</div>
              <div className="module-sub">{m.sub}</div>
            </div>
            <IconArrowRight size={16} className="module-arrow" />
          </div>
        ))}
      </div>

      <div className="features-row">
        {[
          [IconBolt, 'Real-time Execution', 'Code runs on Judge0 CE with multi-language support'],
          [IconCpu, 'Groq AI Analysis', 'Instant AI feedback powered by Llama 3 via Groq'],
          [IconShieldLock, 'Secure Backend', 'API keys stay server-side — data stays private'],
        ].map(([Icon, title, desc]) => (
          <div key={title} className="feature-chip">
            <Icon size={20} className="feature-icon" />
            <div><div className="feature-title">{title}</div><div className="feature-desc">{desc}</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}
