import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmt } from '../api.js';
import { Card, Empty, PageHead } from '../components/ui.jsx';

export default function Projects() {
  const [items, setItems] = useState([]);
  const load = () => api.get('/projects').then(setItems);
  useEffect(() => { load(); }, []);
  const remove = async p => { if (confirm(`Delete "${p.name}" and its ${p.total} test cases?`)) { await api.del(`/projects/${p._id}`); load(); } };
  return (
    <>
      <PageHead title="Projects" desc="Every generation is saved as a project you can review, edit and export.">
        <Link to="/generate" className="btn" style={{ textDecoration: 'none' }}>✦ New generation</Link></PageHead>
      <Card>{items.length ? <div className="table-wrap"><table>
        <thead><tr><th>Name</th><th>URL</th><th>Test cases</th><th>Approved</th><th>Generator</th><th>Updated</th><th></th></tr></thead>
        <tbody>{items.map(p => <tr key={p._id}>
          <td><Link className="link" to={`/projects/${p._id}`}>{p.name}</Link></td><td className="mono">{p.url || '—'}</td><td>{p.total}</td><td>{p.approved}</td>
          <td>{p.lastGenerator || '—'}</td><td>{fmt(p.updatedAt)}</td><td><button className="btn danger sm" onClick={() => remove(p)}>Delete</button></td></tr>)}</tbody>
      </table></div> : <Empty text="No projects yet. Start with Generate." />}</Card>
    </>
  );
}
