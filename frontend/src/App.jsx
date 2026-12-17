import React, { useState } from 'react';
import { DataCtx, Toasts } from './components/ui.jsx';
import Chatbot from './components/Chatbot.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Analytics from './pages/Analytics.jsx';
import Products from './pages/Products.jsx';
import Inventory from './pages/Inventory.jsx';
import Recommendations from './pages/Recommendations.jsx';
import Sales from './pages/Sales.jsx';
import Suppliers from './pages/Suppliers.jsx';
import PurchaseOrders from './pages/PurchaseOrders.jsx';

const PAGES = [
  ['dashboard', '📊', 'Dashboard', Dashboard],
  ['analytics', '📈', 'Demand Analytics', Analytics],
  ['inventory', '📦', 'Inventory', Inventory],
  ['recommendations', '🎯', 'Reorder Advice', Recommendations],
  ['products', '🏷️', 'Products', Products],
  ['sales', '🧾', 'Sales', Sales],
  ['orders', '🚚', 'Purchase Orders', PurchaseOrders],
  ['suppliers', '🏭', 'Suppliers', Suppliers],
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [version, setVersion] = useState(0);
  const [nav, setNav] = useState({});           // extra info passed between pages (e.g. selected product)
  const bump = () => setVersion((v) => v + 1);
  const go = (p, extra = {}) => { setNav(extra); setPage(p); };
  const Current = PAGES.find((p) => p[0] === page)[3];

  return (
    <DataCtx.Provider value={{ version, bump }}>
      <div className="layout">
        <aside className="sidebar">
          <div className="brand"><span>▦</span> InvenIQ<small>Dynamic Inventory & Demand</small></div>
          {PAGES.map(([id, icon, label]) => (
            <button key={id} className={'nav' + (page === id ? ' active' : '')} onClick={() => go(id)}>
              <span>{icon}</span>{label}
            </button>
          ))}
          <div className="side-foot">MySQL · Spring Boot · React</div>
        </aside>
        <main className="main">
          <header className="topbar">
            <h2>{PAGES.find((p) => p[0] === page)[2]}</h2>
            <button className="btn ghost" onClick={bump}>⟳ Refresh data</button>
          </header>
          <div className="content"><Current go={go} nav={nav} /></div>
        </main>
        <Chatbot />
        <Toasts />
      </div>
    </DataCtx.Provider>
  );
}
