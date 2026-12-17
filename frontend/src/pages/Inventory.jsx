import React, { useState } from 'react';
import { useApi, Card, StatusBadge, Loading, num } from '../components/ui.jsx';

const FILTERS = ['ALL', 'STOCKOUT', 'REORDER', 'MONITOR', 'HOLD', 'OVERSTOCK', 'DEAD STOCK'];

export default function Inventory({ go }) {
  const inv = useApi('/inventory');
  const [f, setF] = useState('ALL');
  const [q, setQ] = useState('');
  const rows = (inv.data || []).filter((r) => (f === 'ALL' || r.status === f) && r.product_name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Card title="Inventory with dynamic reorder points" right={<input className="input" placeholder="Search product…" value={q} onChange={(e) => setQ(e.target.value)} />}>
      <div className="chips-row">{FILTERS.map((x) => <button key={x} className={'chip' + (f === x ? ' on' : '')} onClick={() => setF(x)}>{x}</button>)}</div>
      <Loading s={inv} />
      <div className="scroll">
        <table className="tbl hover">
          <thead><tr><th>Product</th><th>Category</th><th className="r">Available</th><th className="r">Reserved</th><th className="r">Incoming</th><th className="r">Position</th>
            <th className="r">Avg/day</th><th className="r">Safety stock</th><th className="r">Reorder point</th><th>Status</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.product_id} className={['STOCKOUT', 'REORDER'].includes(r.status) ? 'attn' : ''} onClick={() => go('analytics', { productId: r.product_id })}>
              <td><b>{r.product_name}</b></td><td>{r.category_name}</td><td className="r">{num(r.available_quantity)}</td><td className="r">{num(r.reserved_quantity)}</td>
              <td className="r">{num(r.incoming_qty)}</td><td className="r"><b>{num(r.inventory_position)}</b></td><td className="r">{num(r.avg_daily, 1)}</td>
              <td className="r">{num(r.safety_stock, 1)}</td><td className="r"><b>{num(r.reorder_point, 1)}</b></td><td><StatusBadge status={r.status} /></td>
            </tr>))}</tbody>
        </table>
      </div>
      <div className="muted sm pad">Inventory position = available + incoming purchase-order quantity. Reserved stock is held separately and never double-counted. Click a row for full analysis.</div>
    </Card>
  );
}
