import React, { useState, useContext } from 'react';
import { api } from '../api.js';
import { useApi, DataCtx, Card, Loading, toast, money, num } from '../components/ui.jsx';

export default function Sales() {
  const { bump } = useContext(DataCtx);
  const prods = useApi('/products');
  const sales = useApi('/sales?limit=30');
  const [pid, setPid] = useState('');
  const [qty, setQty] = useState(1);
  const [result, setResult] = useState(null);

  async function submit(e) {
    e.preventDefault();
    try {
      const r = await api.post('/sales', { product_id: Number(pid), quantity: Number(qty) });
      setResult(r); toast(`Sale recorded. Stock ${r.stock_before} → ${r.stock_after}`); bump();
    } catch (err) { setResult(null); toast(err.message, 'err'); }
  }

  return (
    <div className="grid two">
      <Card title="Record a sale">
        <form className="form" onSubmit={submit}>
          <label>Product<select className="input" required value={pid} onChange={(e) => setPid(e.target.value)}>
            <option value="">Select…</option>{(prods.data || []).map((p) => <option key={p.product_id} value={p.product_id}>{p.product_name} (stock {p.available_quantity})</option>)}</select></label>
          <label>Quantity<input className="input" type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} /></label>
          <button className="btn">Record sale</button>
        </form>
        {result && (
          <div className="result">
            ✅ Sale #{result.sale_id} saved. A database trigger reduced inventory:
            <div className="big">{result.stock_before} → <b>{result.stock_after}</b></div>
            New status: <b>{result.analysis.status}</b> · reorder point {num(result.analysis.reorder_point, 1)}
          </div>
        )}
        <p className="muted sm">Selling more than the available stock is rejected by the trigger and rolled back.</p>
      </Card>
      <Card title="Recent sales">
        <Loading s={sales} />
        <div className="scroll"><table className="tbl">
          <thead><tr><th>#</th><th>Date</th><th>Product</th><th className="r">Qty</th><th className="r">Total</th></tr></thead>
          <tbody>{(sales.data || []).map((s) => <tr key={s.sale_id}><td>{s.sale_id}</td><td>{s.sale_date}</td><td>{s.product_name}</td><td className="r">{s.quantity_sold}</td><td className="r">{money(s.total)}</td></tr>)}</tbody>
        </table></div>
      </Card>
    </div>
  );
}
