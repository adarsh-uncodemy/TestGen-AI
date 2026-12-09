import React from 'react';
export const Badge = ({ k, children }) => <span className={`badge badge-${k}`}>{children || k}</span>;
export const Kpi = ({ label, value, sub }) => (
  <div className="card kpi"><div className="kpi-label">{label}</div><div className="kpi-value">{value}</div>{sub && <div className="kpi-sub">{sub}</div>}</div>
);
export const Card = ({ title, action, children, className = '' }) => (
  <div className={`card ${className}`}>{(title || action) && <div className="card-head"><h3>{title}</h3>{action}</div>}{children}</div>
);
export const Empty = ({ text }) => <div className="empty">{text || 'Nothing here yet.'}</div>;
export const PageHead = ({ title, desc, children }) => (
  <div className="page-head"><div><h1>{title}</h1>{desc && <p>{desc}</p>}</div><div className="page-actions">{children}</div></div>
);
export const Spinner = () => <span className="spinner" aria-hidden="true" />;
