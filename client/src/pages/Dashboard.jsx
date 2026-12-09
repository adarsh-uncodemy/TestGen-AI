import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, fmt } from '../api.js';
import { Card, Empty, Kpi, PageHead } from '../components/ui.jsx';

const COLORS = ['#f97316', '#fbbf24', '#2b1d12', '#dc2626', '#16a34a', '#2563eb', '#a855f7', '#8a7664'];

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [projects, setProjects] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => { Promise.all([api.get('/projects/stats'), api.get('/projects')]).then(([a, b]) => { setS(a); setProjects(b.slice(0, 5)); }).catch(e => setErr(e.message)); }, []);
  const get = (arr, n) => (arr.find(x => x.name === n) || {}).count || 0;

  return (
    <>
      <PageHead title="Dashboard" desc="Generate test cases from a website URL, written requirements, or both.">
        <Link to="/generate" className="btn" style={{ textDecoration: 'none' }}>✦ New generation</Link>
      </PageHead>
      {err && <div className="error">{err} Is the API running and MongoDB connected?</div>}
      {s && (
        <>
          <div className="grid g4">
            <Kpi label="Projects" value={s.projects} />
            <Kpi label="Test cases" value={s.total} />
            <Kpi label="Approved" value={get(s.byStatus, 'approved')} sub={`${get(s.byStatus, 'draft')} still in draft`} />
            <Kpi label="AI generated" value={get(s.bySource, 'ai')} sub={`${get(s.bySource, 'rules')} from rule engine`} />
          </div>
          <div className="grid g2e">
            <Card title="Test cases by type">
              {s.byType.length ? <ResponsiveContainer width="100%" height={260}>
                <PieChart><Pie data={s.byType} dataKey="count" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>{s.byType.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart>
              </ResponsiveContainer> : <Empty text="No test cases yet. Generate your first set." />}
            </Card>
            <Card title="By priority">
              {s.byPriority.length ? <ResponsiveContainer width="100%" height={260}>
                <BarChart data={s.byPriority}><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#f97316" radius={[8, 8, 0, 0]} /></BarChart>
              </ResponsiveContainer> : <Empty />}
            </Card>
          </div>
        </>
      )}
      <Card title="Recent projects" action={<Link className="link" to="/projects">View all</Link>}>
        {projects.length ? <table><thead><tr><th>Name</th><th>URL</th><th>Test cases</th><th>Updated</th></tr></thead>
          <tbody>{projects.map(p => <tr key={p._id}><td><Link className="link" to={`/projects/${p._id}`}>{p.name}</Link></td><td className="mono">{p.url || '—'}</td><td>{p.total}</td><td>{fmt(p.updatedAt)}</td></tr>)}</tbody></table>
          : <Empty text="No projects yet." />}
      </Card>
    </>
  );
}
