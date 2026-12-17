import React, { useState, useContext } from 'react';
import { api } from '../api.js';
import { useApi, DataCtx, Card, Loading, toast } from '../components/ui.jsx';

export default function PurchaseOrders() {
  const { bump } = useContext(DataCtx);
  const [filter, setFilter] = useState('');
  const pos = useApi('/purchase-orders' + (filter ? `?status=${filter}` : ''), [filter]);
  const sups = useApi('/suppliers');
  const prods = useApi('/products');
  const [sid, setSid] = useState('');
  const [lines, setLines] = useState({});       // product_id -> qty
  const [received, setReceived] = useState(null);

  const supProducts = (prods.data || []).filter((p) => String(p.supplier_id) === String(sid));
  const chosen = Object.entries(lines).filter(([, q]) => Number(q) > 0);

  async function create(e) {
    e.preventDefault();
    try {
      const r = await api.post('/purchase-orders', { supplier_id: Number(sid), items: chosen.map(([id, q]) => ({ product_id: Number(id), quantity: Number(q) })) });
      toast(`Purchase order #${r.purchase_order_id} created`); setLines({}); bump();
    } catch (err) { toast(err.message, 'err'); }
  }
  async function receive(id) {
    try {
      const r = await api.post(`/purchase-orders/${id}/receive`);
      setReceived(r); toast(`PO #${id} received — inventory updated`); bump();
    } catch (err) { toast(err.message, 'err'); }
  }

  return (
    <>
      <div className="grid two wide-left">
        <Card title="Purchase orders" right={
          <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All</option><option value="PENDING">Pending</option><option value="RECEIVED">Received</option></select>}>
          <Loading s={pos} />
          <div className="scroll"><table className="tbl">
            <thead><tr><th>PO</th><th>Supplier</th><th>Items</th><th>Ordered</th><th>Expected</th><th>Status</th><th /></tr></thead>
            <tbody>{(pos.data || []).map((p) => (
              <tr key={p.purchase_order_id}>
                <td><b>#{p.purchase_order_id}</b></td><td>{p.supplier_name}</td>
                <td className="sm">{p.items.map((i) => `${i.product_name} × ${i.ordered_quantity}`).join(', ')}</td>
                <td>{p.order_date}</td><td>{p.status === 'RECEIVED' ? `got ${p.actual_delivery_date}` : p.expected_delivery_date}</td>
                <td><span className={'badge ' + (p.status === 'PENDING' ? 'b-warn' : 'b-ok')}>{p.status}</span></td>
                <td>{p.status === 'PENDING' && <button className="btn green sm" onClick={() => receive(p.purchase_order_id)}>Receive</button>}</td>
              </tr>))}</tbody>
          </table></div>
          {received && (
            <div className="result">✅ PO #{received.purchase_order_id} received. Trigger increased inventory:
              {received.items.map((i) => <div key={i.item_id} className="big sm">{i.product_name}: {i.stock_before} → <b>{i.stock_after}</b></div>)}</div>
          )}
        </Card>
        <Card title="Create purchase order">
          <form className="form" onSubmit={create}>
            <label>Supplier<select className="input" required value={sid} onChange={(e) => { setSid(e.target.value); setLines({}); }}>
              <option value="">Select…</option>{(sups.data || []).map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name} ({s.average_lead_time}d)</option>)}</select></label>
            {sid && supProducts.map((p) => (
              <label key={p.product_id} className="line">{p.product_name} <small>(stock {p.available_quantity})</small>
                <input className="input sm" type="number" min="0" placeholder="qty" value={lines[p.product_id] || ''} onChange={(e) => setLines({ ...lines, [p.product_id]: e.target.value })} /></label>))}
            <button className="btn" disabled={!chosen.length}>Create PO ({chosen.length} item{chosen.length === 1 ? '' : 's'})</button>
          </form>
          <p className="muted sm">Expected delivery = today + the longest product lead time in the order.</p>
        </Card>
      </div>
    </>
  );
}
