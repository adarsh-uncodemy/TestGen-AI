import React, { useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Generate from './pages/Generate.jsx';
import Projects from './pages/Projects.jsx';
import ProjectDetail from './pages/ProjectDetail.jsx';

const NAV = [['/', 'Dashboard', '◎'], ['/generate', 'Generate', '✦'], ['/projects', 'Projects', '▤']];

export default function App() {
  const [health, setHealth] = useState(null);
  useEffect(() => { api.get('/health').then(setHealth).catch(() => setHealth({ status: 'down' })); }, []);
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="logo">T</span><div><b>TestGen AI</b><small>Test case generator</small></div></div>
        <nav>{NAV.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}><span className="nav-ico">{icon}</span>{label}</NavLink>))}</nav>
        <div className="side-foot">
          {health?.status === 'down' ? 'API not reachable. Start the server.' :
            health?.ai ? `AI engine on (${health.model}). Rule engine is the fallback.` : 'AI key not set: using the built-in rule engine. Add ANTHROPIC_API_KEY in server/.env for AI generation.'}
        </div>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/generate" element={<Generate health={health} />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectDetail health={health} />} />
        </Routes>
      </main>
    </div>
  );
}
