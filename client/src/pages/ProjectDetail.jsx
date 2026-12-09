import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, fmt, TYPES } from '../api.js';
import { Badge, Card, Empty, PageHead, Spinner } from '../components/ui.jsx';

const BLANK = { title: '', area: 'General', type: 'functional', priority: 'P2', preconditions: '', steps: '', testData: '', expected: '' };

export default function ProjectDetail({ health }) {
  const { id } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const [project, setProject] = useState(null);
  const [cases, setCases] = useState([]);
  const [f, setF] = useState({ type: '', priority: '', status: '', q: '' });
  const [sel, setSel] = useState([]);
  const [edit, setEdit] = useState(null);
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState(loc.state?.notice || '');
  const [busy, setBusy] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const load = useCallback(async () => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    const [p, c] = await Promise.all([api.get(`/projects/${id}`), api.get(`/projects/${id}/testcases?${qs}`)]);
    setProject(p); setCases(c); setSel([]);
  }, [id, f]);
  useEffect(() => { load().catch(e => setMsg(e.message)); }, [load]);

  const flash = m => { setMsg(m); };
  const bulk = async status => { await api.post(`/projects/${id}/testcases/bulk-status`, { ids: sel, status }); load(); };
  const bulkDelete = async () => { if (confirm(`Delete ${sel.length} test case(s)?`)) { await api.post(`/projects/${id}/testcases/bulk-delete`, { ids: sel }); load(); } };
  const setStatus = async (t, status) => { await api.patch(`/testcases/${t._id}`, { status }); load(); };
  const toggle = tid => setSel(s => s.includes(tid) ? s.filter(x => x !== tid) : [...s, tid]);
  const allSel = cases.length > 0 && sel.length === cases.length;

  const save = async () => {
    const body = { ...edit, steps: typeof edit.steps === 'string' ? edit.steps : edit.steps.join('\n') };
    try {
      if (edit._id) await api.patch(`/testcases/${edit._id}`, body); else await api.post(`/projects/${id}/testcases`, { ...body, steps: body.steps.split('\n').map(s => s.trim()).filter(Boolean) });
      setEdit(null); load();
    } catch (e) { flash(e.message); }
  };
  const regenerate = async (replace) => {
    if (replace && !confirm('Replace all generated test cases? Manually added cases are kept.')) return;
    setBusy(true); flash('');
    try { const r = await api.post(`/projects/${id}/generate`, { mode: 'auto', replace, count: 25 }); flash(`${r.created} new test case(s) added${r.skippedDuplicates ? `, ${r.skippedDuplicates} duplicate(s) skipped` : ''}. ${r.notice || ''}`); await load(); }
    catch (e) { flash(e.message); } finally { setBusy(false); }
  };
  const remove = async () => { if (confirm('Delete this project and all its test cases?')) { await api.del(`/projects/${id}`); nav('/projects'); } };
  const a = project?.pageAnalysis;

  if (!project) return <p>Loading…</p>;
  return (
    <>
      <PageHead title={project.name} desc={`${project.url || 'Requirements only'} · updated ${fmt(project.updatedAt)}`}>
        <button className="btn ghost" onClick={() => setEdit({ ...BLANK })}>+ Add test case</button>
        <button className="btn ghost" disabled={busy} onClick={() => regenerate(false)}>{busy ? <><Spinner />Working…</> : 'Generate more'}</button>
        <button className="btn ghost" disabled={busy} onClick={() => regenerate(true)}>Regenerate</button>
        <button className="btn danger" onClick={remove}>Delete</button>
      </PageHead>
      {msg && <div className="warn-box" role="status">{msg}</div>}

      <Card className="mb" title="Export" action={<span style={{ color: 'var(--muted)', fontSize: 12 }}>{cases.length} shown</span>}>
        <div className="chips">
          {[['csv', 'CSV (Excel)'], ['json', 'JSON'], ['md', 'Markdown']].map(([k, l]) => <a key={k} className="btn ghost sm" style={{ textDecoration: 'none' }} href={`/api/projects/${id}/export?format=${k}`}>{l}</a>)}
          <a className="btn sm" style={{ textDecoration: 'none' }} href={`/api/projects/${id}/export?format=csv&status=approved`}>Approved only (CSV)</a>
        </div>
      </Card>

      {a && (
        <Card title="Page analysis" className="mb" action={<button className="link" onClick={() => setShowAnalysis(!showAnalysis)}>{showAnalysis ? 'Hide' : 'Show'}</button>}>
          {showAnalysis ? <div className="kv">
            <b>Title</b><span>{a.title || '—'}</span><b>Status / load</b><span>{a.status} · {a.loadMs} ms</span>
            <b>Forms</b><span>{a.forms.map(fm => `${fm.name} (${fm.fields.map(x => x.label || x.name || x.type).join(', ')})`).join('; ') || 'none found'}</span>
            <b>Buttons</b><span>{a.buttons.join(', ') || '—'}</span><b>Navigation</b><span>{a.navLinks.join(', ') || '—'}</span>
            <b>Accessibility</b><span>{a.imagesWithoutAlt} of {a.imageCount} images lack alt text · {a.headings.h1Count} H1 · lang "{a.lang || 'missing'}"</span>
          </div> : <span style={{ color: 'var(--muted)' }}>{a.forms.length} form(s), {a.buttons.length} button(s), {a.linkCount} link(s) detected.</span>}
        </Card>
      )}

      <Card>
        <div className="filters">
          <input className="input" placeholder="Search title" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
          <select className="input" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="">All types</option>{TYPES.map(t => <option key={t}>{t}</option>)}</select>
          <select className="input" value={f.priority} onChange={e => setF({ ...f, priority: e.target.value })}><option value="">All priorities</option>{['P1', 'P2', 'P3'].map(t => <option key={t}>{t}</option>)}</select>
          <select className="input" value={f.status} onChange={e => setF({ ...f, status: e.target.value })}><option value="">All statuses</option>{['draft', 'approved', 'rejected'].map(t => <option key={t}>{t}</option>)}</select>
        </div>
        {sel.length > 0 && <div className="bulkbar"><b>{sel.length} selected</b>
          <button className="btn sm" onClick={() => bulk('approved')}>Approve</button><button className="btn ghost sm" onClick={() => bulk('rejected')}>Reject</button>
          <button className="btn ghost sm" onClick={() => bulk('draft')}>Mark draft</button><button className="btn danger sm" onClick={bulkDelete}>Delete</button></div>}
        {cases.length ? <div className="table-wrap"><table>
          <thead><tr><th><input type="checkbox" aria-label="Select all" checked={allSel} onChange={() => setSel(allSel ? [] : cases.map(c => c._id))} /></th><th>ID</th><th>Title</th><th>Type</th><th>Priority</th><th>Status</th><th>Source</th><th></th></tr></thead>
          <tbody>{cases.map(t => (
            <React.Fragment key={t._id}>
              <tr className="row-click">
                <td><input type="checkbox" aria-label={`Select ${t.tcId}`} checked={sel.includes(t._id)} onChange={() => toggle(t._id)} /></td>
                <td className="mono">{t.tcId}</td>
                <td onClick={() => setOpen(open === t._id ? null : t._id)}><b>{t.title}</b><div style={{ color: 'var(--muted)', fontSize: 12 }}>{t.area}</div></td>
                <td><Badge k={t.type} /></td><td><Badge k={t.priority} /></td><td><Badge k={t.status} /></td><td><Badge k={t.source} /></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn ghost sm" onClick={() => setEdit({ ...t, steps: t.steps.join('\n') })}>Edit</button>{' '}
                  {t.status !== 'approved' && <button className="btn sm" onClick={() => setStatus(t, 'approved')}>Approve</button>}</td>
              </tr>
              {open === t._id && <tr><td></td><td colSpan={7}>
                <div className="kv">
                  {t.preconditions && <><b>Preconditions</b><span>{t.preconditions}</span></>}
                  <b>Steps</b><ol className="steps-list">{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
                  {t.testData && <><b>Test data</b><span className="mono">{t.testData}</span></>}
                  <b>Expected result</b><span>{t.expected}</span></div></td></tr>}
            </React.Fragment>))}</tbody>
        </table></div> : <Empty text="No test cases match. Clear the filters or generate more." />}
      </Card>

      {edit && (
        <div className="drawer-bg" onClick={() => setEdit(null)}>
          <div className="drawer" role="dialog" aria-label="Edit test case" onClick={e => e.stopPropagation()}>
            <div className="card-head"><h2 style={{ margin: 0 }}>{edit._id ? `Edit ${edit.tcId}` : 'New test case'}</h2><button className="btn ghost sm" onClick={() => setEdit(null)}>Close</button></div>
            <div className="field"><label htmlFor="e-title">Title</label><input id="e-title" className="input" value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /></div>
            <div className="filters">
              <div className="field" style={{ flex: 1 }}><label htmlFor="e-type">Type</label><select id="e-type" className="input" value={edit.type} onChange={e => setEdit({ ...edit, type: e.target.value })}>{TYPES.map(t => <option key={t}>{t}</option>)}</select></div>
              <div className="field" style={{ flex: 1 }}><label htmlFor="e-pri">Priority</label><select id="e-pri" className="input" value={edit.priority} onChange={e => setEdit({ ...edit, priority: e.target.value })}>{['P1', 'P2', 'P3'].map(t => <option key={t}>{t}</option>)}</select></div>
              <div className="field" style={{ flex: 1 }}><label htmlFor="e-area">Area</label><input id="e-area" className="input" value={edit.area} onChange={e => setEdit({ ...edit, area: e.target.value })} /></div>
            </div>
            <div className="field"><label htmlFor="e-pre">Preconditions</label><input id="e-pre" className="input" value={edit.preconditions} onChange={e => setEdit({ ...edit, preconditions: e.target.value })} /></div>
            <div className="field"><label htmlFor="e-steps">Steps (one per line)</label><textarea id="e-steps" className="input" style={{ minHeight: 120 }} value={edit.steps} onChange={e => setEdit({ ...edit, steps: e.target.value })} /></div>
            <div className="field"><label htmlFor="e-data">Test data</label><input id="e-data" className="input" value={edit.testData} onChange={e => setEdit({ ...edit, testData: e.target.value })} /></div>
            <div className="field"><label htmlFor="e-exp">Expected result</label><textarea id="e-exp" className="input" value={edit.expected} onChange={e => setEdit({ ...edit, expected: e.target.value })} /></div>
            <button className="btn" disabled={!edit.title.trim()} onClick={save}>Save test case</button>
          </div>
        </div>
      )}
    </>
  );
}
