import React, { useContext, useState } from 'react';
import { api } from '../api.js';
import { useApi, DataCtx, Card, StatusBadge, Loading, toast, num, money } from '../components/ui.jsx';

export default function Recommendations({ go }) {
  const { bump } = useContext(DataCtx);
  const inv = useApi('/inventory');
  const [busy, setBusy] = useState(null);
  const order = ['STOCKOUT', 'REORDER', 'MONITOR', 'DEAD STOCK', 'OVERSTOCK', 'HOLD'];
  const rows = [...(inv.data || [])].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  async function createPo(r) {
    setBusy(r.product_id);
    try {
      const po = await api.post('/purchase-orders', { supplier_id: r.supplier_id, items: [{ product_id: r.product_id, quantity: Number(r.recommended_order_qty) }] });
      toast(`PO #${po.purchase_order_id} created for ${r.product_name}`); bump();
    } catch (e) { toast(e.message, 'err'); }
    setBusy(null);
  }

  return (
    <Card title="Reorder recommendations (calculated in SQL)">
      <Loading s={inv} />
      <div className="scroll">
        <table className="tbl">
          <thead><tr><th>Product</th><th className="r">Position</th><th className="r">Avg/day</th><th className="r">Lead time</th><th className="r">Safety</th><th className="r">Reorder pt</th>
            <th>Action</th><th>Why</th><th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.product_id}>
              <td><a onClick={() => go('analytics', { productId: r.product_id })}><b>{r.product_name}</b></a><div className="muted sm">{r.supplier_name}</div></td>
              <td className="r">{num(r.inventory_position)}</td><td className="r">{num(r.avg_daily, 1)}</td><td className="r">{r.lead_time_days} d</td>
              <td className="r">{num(r.safety_stock, 1)}</td><td className="r"><b>{num(r.reorder_point, 1)}</b></td>
              <td><StatusBadge status={r.status} />{r.recommended_order_qty > 0 && <div className="sm"><b>Order {num(r.recommended_order_qty)}</b> (≈ {money(r.recommended_order_qty * r.unit_price * 0.6)})</div>}</td>
              <td className="why">{r.explanation}</td>
              <td>{r.recommended_order_qty > 0 && <button className="btn sm" disabled={busy === r.product_id} onClick={() => createPo(r)}>Create PO</button>}</td>
            </tr>))}</tbody>
        </table>
      </div>
    </Card>
  );
}
