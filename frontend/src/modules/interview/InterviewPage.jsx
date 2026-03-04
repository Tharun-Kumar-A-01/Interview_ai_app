import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import InterviewProctor from './InterviewProctor';
import AIInterview from './AIInterview';

export default function InterviewPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState('proctor'); // proctor | interview

  const handleProctorComplete = () => {
    // Enter fullscreen — stays on for entire interview + coding flow
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    setStep('interview');
  };

  const handleInterviewComplete = (results) => {
    sessionStorage.setItem('interviewResults', JSON.stringify(results));
    navigate('/coding');
  };

  const handleInterviewSkip = (results) => {
    sessionStorage.setItem('interviewResults', JSON.stringify(results));
    navigate('/coding');
  };

  if (step === 'proctor') {
    return <InterviewProctor onComplete={handleProctorComplete} />;
  }

  return <AIInterview onComplete={handleInterviewComplete} onSkip={handleInterviewSkip} />;
}
