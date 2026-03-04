import { NavLink } from 'react-router-dom';
import { IconCode, IconMessageCircle, IconMicrophone, IconChartBar, IconFileText, IconBolt } from '@tabler/icons-react';

export default function Navbar() {
  return (
    <nav className="main-nav">
      <NavLink to="/" className="nav-logo"><IconBolt size={18} /> InterviewAI</NavLink>
      <div className="nav-links">
        <NavLink to="/evaluation" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
          <IconMicrophone size={16} /> Evaluation
        </NavLink>
        <NavLink to="/coding" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
          <IconCode size={16} /> Coding
        </NavLink>
        <NavLink to="/behavioral" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
          <IconMessageCircle size={16} /> Behavioral
        </NavLink>
        <NavLink to="/progress" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
          <IconChartBar size={16} /> Progress
        </NavLink>
        <NavLink to="/report" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
          <IconFileText size={16} /> Reports
        </NavLink>
      </div>
    </nav>
  );
}
