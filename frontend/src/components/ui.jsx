import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api.js';

/* Global "data version": bump() after any write so every page refetches live numbers. */
export const DataCtx = createContext({ version: 0, bump: () => {} });

export function useApi(path, deps = []) {
  const { version } = useContext(DataCtx);
  const [state, set] = useState({ data: null, loading: true, error: null });
  const load = useCallback(() => {
    if (!path) return;
    set((s) => ({ ...s, loading: true }));
    api.get(path).then((data) => set({ data, loading: false, error: null }))
      .catch((e) => set({ data: null, loading: false, error: e.message }));
  }, [path]);
  useEffect(load, [load, version, ...deps]);
  return { ...state, reload: load };
}

/* tiny toast system */
let pushToast = () => {};
export const toast = (msg, type = 'ok') => pushToast(msg, type);
export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    pushToast = (msg, type) => {
      const id = Math.random();
      setItems((l) => [...l, { id, msg, type }]);
      setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), 5000);
    };
  }, []);
  return <div className="toasts">{items.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>)}</div>;
}

export const STATUS_COLORS = {
  HOLD: '#16a34a', MONITOR: '#d97706', REORDER: '#ea580c', OVERSTOCK: '#2563eb', 'DEAD STOCK': '#7c3aed', STOCKOUT: '#dc2626',
};
export const StatusBadge = ({ status }) => (
  <span className="badge" style={{ background: STATUS_COLORS[status] + '1f', color: STATUS_COLORS[status], borderColor: STATUS_COLORS[status] + '55' }}>{status}</span>
);

export const Card = ({ title, right, children, className = '' }) => (
  <section className={`card ${className}`}>
    {(title || right) && <header className="card-h"><h3>{title}</h3><div>{right}</div></header>}
    {children}
  </section>
);

export const Stat = ({ label, value, sub, color }) => (
  <div className="stat" style={color ? { borderTopColor: color } : null}>
    <div className="stat-l">{label}</div>
    <div className="stat-v" style={color ? { color } : null}>{value}</div>
    {sub && <div className="stat-s">{sub}</div>}
  </div>
);

export const Loading = ({ s }) => s.loading && !s.data ? <div className="muted pad">Loading…</div> : s.error ? <div className="err pad">⚠ {s.error}</div> : null;

export const num = (v, d = 0) => (v == null ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: d }));
export const money = (v) => (v == null ? '—' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0 }));
