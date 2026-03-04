import { Routes, Route } from 'react-router-dom';
import Navbar from './shared/components/Navbar';
import HomePage from './modules/home/HomePage';
import InterviewPage from './modules/interview/InterviewPage';
import CodingPage from './modules/coding/CodingPage';
import BehavioralPage from './modules/behavioral/BehavioralPage';
import ProgressPage from './modules/progress/ProgressPage';
import ReportPage from './modules/report/ReportPage';

function App() {
  return (
    <div className="app">
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/evaluation" element={<InterviewPage />} />
          <Route path="/coding" element={<CodingPage />} />
          <Route path="/behavioral" element={<BehavioralPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/report" element={<ReportPage />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
