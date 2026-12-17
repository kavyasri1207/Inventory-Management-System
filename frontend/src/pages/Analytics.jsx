import React, { useState, useEffect, useContext } from 'react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { api } from '../api.js';
import { useApi, DataCtx, Card, Stat, StatusBadge, Loading, toast, num, STATUS_COLORS } from '../components/ui.jsx';

/* This page follows the demo story:
   pick product → history → moving average → variation → lead time → safety stock → reorder point → status
   → record sale (trigger lowers stock) → create PO → receive PO (trigger raises stock). */
export default function Analytics({ nav, go }) {
  const { bump } = useContext(DataCtx);
  const products = useApi('/products');
  const inv = useApi('/inventory');
  const [pid, setPid] = useState(nav?.productId || '');
  useEffect(() => { if (!pid && products.data?.length) setPid(products.data[0].product_id); }, [products.data, pid]);
  const d = useApi(pid ? `/products/${pid}/demand` : null);
  const [saleQty, setSaleQty] = useState(5);
  const [poQty, setPoQty] = useState('');
  const [log, setLog] = useState([]);
  const [lastPo, setLastPo] = useState(null);
  const sm = d.data?.summary;
  useEffect(() => { setLog([]); setLastPo(null); setPoQty(''); }, [pid]);

  const addLog = (text, kind = 'ok') => setLog((l) => [{ text, kind }, ...l]);

  async function recordSale() {
    try {
      const r = await api.post('/sales', { product_id: Number(pid), quantity: Number(saleQty) });
      addLog(`🧾 Sale #${r.sale_id}: sold ${r.quantity_sold}. Trigger reduced stock ${r.stock_before} → ${r.stock_after}. New status: ${r.analysis.status}`);
      toast(`Stock ${r.stock_before} → ${r.stock_after}`); bump();
    } catch (e) { addLog('❌ ' + e.message, 'err'); toast(e.message, 'err'); }
  }
  async function createPo() {
    const qty = Number(poQty || sm.recommended_order_qty || 50);
    try {
      const r = await api.post('/purchase-orders', { supplier_id: sm.supplier_id, items: [{ product_id: Number(pid), quantity: qty }] });
      setLastPo(r.purchase_order_id);
      addLog(`📝 Purchase order #${r.purchase_order_id} created for ${qty} units (expected ${r.expected_delivery_date}). Incoming quantity now counts in inventory position.`);
      toast('Purchase order created'); bump();
    } catch (e) { addLog('❌ ' + e.message, 'err'); toast(e.message, 'err'); }
  }
  async function receivePo() {
    try {
      const r = await api.post(`/purchase-orders/${lastPo}/receive`);
      const it = r.items[0];
      addLog(`📥 PO #${lastPo} received. Trigger increased stock ${it.stock_before} → ${it.stock_after}.`);
      toast(`Stock ${it.stock_before} → ${it.stock_after}`); setLastPo(null); bump();
    } catch (e) { addLog('❌ ' + e.message, 'err'); toast(e.message, 'err'); }
  }

  const series = (d.data?.series || []).map((r) => ({ ...r, qty: Number(r.qty), ma7: Number(r.ma7) }));
  const inventory = inv.data || [];
  const byDemand = [...inventory].sort((a, b) => b.avg_daily - a.avg_daily);

  return (
    <>
      <Card title="Select a product" right={
        <select className="input" value={pid} onChange={(e) => setPid(e.target.value)}>
          {(products.data || []).map((p) => <option key={p.product_id} value={p.product_id}>{p.product_name}</option>)}
        </select>}>
        <Loading s={d} />
        {sm && (
          <div className="grid stats">
            <Stat label="Avg daily demand" value={num(sm.avg_daily, 2)} sub={`weekly ${num(sm.avg_weekly, 1)}`} />
            <Stat label="Demand variation (σ)" value={num(sm.std_daily, 2)} sub="STDDEV_POP of daily sales" />
            <Stat label="Supplier lead time" value={`${sm.lead_time_days} d`} sub={sm.supplier_name} />
            <Stat label="Safety stock" value={num(sm.safety_stock, 1)} sub="Z × σ × √lead time" color="#d97706" />
            <Stat label="Dynamic reorder point" value={num(sm.reorder_point, 1)} sub={`${num(sm.lead_time_demand, 1)} + ${num(sm.safety_stock, 1)}`} color="#2563eb" />
            <Stat label="Inventory position" value={num(sm.inventory_position)} sub={`${sm.available_quantity} avail + ${sm.incoming_qty} incoming`} />
          </div>
        )}
      </Card>

      {sm && (
        <>
          <div className="grid two">
            <Card title="Historical sales (bars) & 7-day moving average (line) — last 90 days">
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="sale_day" tickFormatter={(x) => x.slice(5)} minTickGap={28} fontSize={11} />
                  <YAxis fontSize={11} /><Tooltip /><Legend />
                  <Bar dataKey="qty" name="Units sold" fill="#bfdbfe" />
                  <Line type="monotone" dataKey="ma7" name="7-day moving avg" stroke="#1d4ed8" strokeWidth={2.5} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </Card>
            <Card title="Decision" right={<StatusBadge status={sm.status} />}>
              <p className="explain">{sm.explanation}</p>
              <div className="formula">
                <div><span>Expected demand in lead time</span><b>{num(sm.avg_daily, 2)} × {sm.lead_time_days} = {num(sm.lead_time_demand, 1)}</b></div>
                <div><span>Safety stock (Z = 1.65)</span><b>1.65 × {num(sm.std_daily, 2)} × √{sm.lead_time_days} = {num(sm.safety_stock, 1)}</b></div>
                <div className="total"><span>Reorder point</span><b>{num(sm.reorder_point, 1)}</b></div>
                <div><span>Inventory position</span><b>{sm.available_quantity} + {sm.incoming_qty} = {sm.inventory_position}</b></div>
                <div><span>Reserved (not sellable)</span><b>{sm.reserved_quantity}</b></div>
                <div><span>Last sale</span><b>{sm.days_since_last_sale} day(s) ago</b></div>
                <div><span>Demand growth (30d vs prev 30d)</span><b>{sm.growth_pct == null ? '—' : sm.growth_pct + '%'}</b></div>
              </div>
              <div className="legend-row">
                {['HOLD', 'MONITOR', 'REORDER', 'DEAD STOCK'].map((s) => (
                  <span key={s} className={'pill' + (sm.status === s ? ' on' : '')} style={sm.status === s ? { background: STATUS_COLORS[s], color: '#fff' } : null}>{s}</span>))}
                {['STOCKOUT', 'OVERSTOCK'].map((s) => sm.status === s && <span key={s} className="pill on" style={{ background: STATUS_COLORS[s], color: '#fff' }}>{s}</span>)}
              </div>
            </Card>
          </div>

          <Card title="Live demo actions — watch the database triggers update inventory">
            <div className="actions">
              <div className="act">
                <h4>① Record a sale</h4>
                <div className="row"><input className="input sm" type="number" min="1" value={saleQty} onChange={(e) => setSaleQty(e.target.value)} />
                  <button className="btn" onClick={recordSale}>Record sale</button></div>
                <div className="muted sm">Current stock: <b>{sm.available_quantity}</b></div>
              </div>
              <div className="act">
                <h4>② Create purchase order</h4>
                <div className="row"><input className="input sm" type="number" min="1" placeholder={String(sm.recommended_order_qty || 50)} value={poQty} onChange={(e) => setPoQty(e.target.value)} />
                  <button className="btn" onClick={createPo}>Create PO</button></div>
                <div className="muted sm">Suggested quantity: <b>{sm.recommended_order_qty || '—'}</b></div>
              </div>
              <div className="act">
                <h4>③ Receive purchase order</h4>
                <button className="btn green" disabled={!lastPo} onClick={receivePo}>{lastPo ? `Receive PO #${lastPo}` : 'Create a PO first'}</button>
                <div className="muted sm">Or receive any PO on the <a onClick={() => go('orders')}>Purchase Orders</a> page.</div>
              </div>
            </div>
            {log.length > 0 && <div className="log">{log.map((l, i) => <div key={i} className={l.kind}>{l.text}</div>)}</div>}
          </Card>
        </>
      )}

      <div className="grid two">
        <Card title="High-demand products (avg units/day)">
          <table className="tbl"><tbody>{byDemand.slice(0, 5).map((r) => (
            <tr key={r.product_id} onClick={() => setPid(r.product_id)}><td>{r.product_name}</td><td className="r">{num(r.avg_daily, 1)}</td><td><StatusBadge status={r.status} /></td></tr>))}</tbody></table>
        </Card>
        <Card title="Low-demand products (avg units/day)">
          <table className="tbl"><tbody>{byDemand.slice(-5).reverse().map((r) => (
            <tr key={r.product_id} onClick={() => setPid(r.product_id)}><td>{r.product_name}</td><td className="r">{num(r.avg_daily, 2)}</td><td><StatusBadge status={r.status} /></td></tr>))}</tbody></table>
        </Card>
        <Card title="No sales in the configured period (dead stock)">
          <table className="tbl"><tbody>{inventory.filter((r) => r.status === 'DEAD STOCK').map((r) => (
            <tr key={r.product_id} onClick={() => setPid(r.product_id)}><td>{r.product_name}</td><td className="r">{r.days_since_last_sale} days since last sale</td><td className="r">{r.available_quantity} units</td></tr>))}
            {!inventory.some((r) => r.status === 'DEAD STOCK') && <tr><td className="muted">None 🎉</td></tr>}</tbody></table>
        </Card>
        <Card title="Demand variability (σ of daily sales) — most volatile">
          <table className="tbl"><tbody>{[...inventory].sort((a, b) => b.std_daily - a.std_daily).slice(0, 5).map((r) => (
            <tr key={r.product_id} onClick={() => setPid(r.product_id)}><td>{r.product_name}</td><td className="r">σ {num(r.std_daily, 1)}</td><td className="r muted">avg {num(r.avg_daily, 1)}</td></tr>))}</tbody></table>
        </Card>
      </div>
    </>
  );
}
