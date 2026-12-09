import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, TYPES } from '../api.js';
import { Card, PageHead, Spinner } from '../components/ui.jsx';

const EXAMPLE = `Users can sign up with an email and a password of at least 8 characters.
A registered user can log in and is redirected to the dashboard.
After 5 failed login attempts the account is locked for 15 minutes.
Users can reset their password using a link sent by email.`;

export default function Generate({ health }) {
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', url: '', requirements: '', mode: 'auto', count: 25, types: [...TYPES] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState(null);
  const [checking, setChecking] = useState(false);

  const toggle = t => setF(s => ({ ...s, types: s.types.includes(t) ? s.types.filter(x => x !== t) : [...s.types, t] }));
  const analyze = async () => {
    setChecking(true); setErr(''); setPreview(null);
    try { setPreview(await api.post('/projects/analyze', { url: f.url })); } catch (e) { setErr(e.message); } finally { setChecking(false); }
  };
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api.post('/projects/generate', f);
      nav(`/projects/${r.project._id}`, { state: { notice: `${r.created} test cases created with the ${r.generator === 'ai' ? 'AI engine' : 'rule engine'}.${r.notice ? ' ' + r.notice : ''}` } });
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <>
      <PageHead title="Generate test cases" desc="Give TestGen AI a website, requirements, or both. It reads the page and writes the test cases." />
      {err && <div className="error">{err}</div>}
      <form onSubmit={submit}>
        <div className="grid g2">
          <Card title="Input">
            <div className="field"><label htmlFor="name">Project name (optional)</label><input id="name" className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. Checkout flow" /></div>
            <div className="field"><label htmlFor="url">Website URL</label>
              <div style={{ display: 'flex', gap: 8 }}><input id="url" className="input" value={f.url} onChange={e => setF({ ...f, url: e.target.value })} placeholder="https://example.com/login" />
                <button type="button" className="btn ghost" disabled={!f.url || checking} onClick={analyze}>{checking ? 'Checking…' : 'Preview scan'}</button></div>
              <div className="hint">The page is fetched by the server. Forms, fields, buttons, links and accessibility basics are extracted.</div></div>
            <div className="field"><label htmlFor="req">Requirements</label>
              <textarea id="req" className="input" style={{ minHeight: 170 }} value={f.requirements} onChange={e => setF({ ...f, requirements: e.target.value })} placeholder="One requirement or user story per line" />
              <div className="hint"><button type="button" className="link" onClick={() => setF({ ...f, requirements: EXAMPLE })}>Insert an example</button></div></div>
          </Card>
          <Card title="Options">
            <div className="field"><label>Generator</label>
              <select className="input" value={f.mode} onChange={e => setF({ ...f, mode: e.target.value })}>
                <option value="auto">Automatic (AI if available, otherwise rules)</option>
                <option value="ai" disabled={!health?.ai}>AI engine{health?.ai ? '' : ' (needs API key)'}</option>
                <option value="rules">Rule engine (offline)</option></select></div>
            <div className="field"><label htmlFor="count">Approximate number of test cases: {f.count}</label>
              <input id="count" type="range" min="5" max="80" step="5" value={f.count} onChange={e => setF({ ...f, count: Number(e.target.value) })} style={{ width: '100%' }} /></div>
            <div className="field"><label>Test types</label>
              <div className="chips">{TYPES.map(t => <button type="button" key={t} className={`chip ${f.types.includes(t) ? 'on' : ''}`} aria-pressed={f.types.includes(t)} onClick={() => toggle(t)}>{t}</button>)}</div></div>
            <button className="btn" disabled={busy || (!f.url.trim() && !f.requirements.trim()) || !f.types.length}>{busy ? <><Spinner />Generating…</> : '✦ Generate test cases'}</button>
            {busy && <div className="hint">AI generation can take up to a minute.</div>}
          </Card>
        </div>
      </form>
      {preview && (
        <Card title="What the scan found" className="mt">
          {preview.warning && <div className="warn-box">{preview.warning}</div>}
          <div className="kv">
            <b>Title</b><span>{preview.title || '—'}</span><b>HTTP status</b><span>{preview.status} · {preview.loadMs} ms · {preview.https ? 'HTTPS' : 'HTTP'}</span>
            <b>Forms</b><span>{preview.forms.length} ({preview.forms.reduce((s, x) => s + x.fields.length, 0)} fields)</span>
            <b>Buttons</b><span>{preview.buttons.slice(0, 8).join(', ') || '—'}</span><b>Navigation</b><span>{preview.navLinks.join(', ') || '—'}</span>
            <b>Links / images</b><span>{preview.linkCount} links, {preview.imageCount} images ({preview.imagesWithoutAlt} without alt text)</span>
          </div>
        </Card>
      )}
    </>
  );
}
