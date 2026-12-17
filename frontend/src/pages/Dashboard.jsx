import React from 'react';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts';
import { useApi, Card, Stat, StatusBadge, Loading, num, money, STATUS_COLORS } from '../components/ui.jsx';

const PALETTE = ['#2563eb', '#0891b2', '#16a34a', '#d97706', '#7c3aed'];

export default function Dashboard({ go }) {
  const sum = useApi('/dashboard/summary');
  const trend = useApi('/sales/trend');
  const top = useApi('/analytics/top-products?limit=6');
  const cat = useApi('/analytics/category-inventory');
  const alerts = useApi('/inventory/alerts');
  const inv = useApi('/inventory');
  const s = sum.data;

  const growth = (inv.data || []).filter((r) => r.growth_pct != null)
    .sort((a, b) => b.growth_pct - a.growth_pct);
  const growthChart = [...growth.slice(0, 4), ...growth.slice(-4)].filter((v, i, a) => a.indexOf(v) === i)
    .map((r) => ({ name: r.product_name, growth: Number(r.growth_pct) }));
  const statusPie = s ? [['HOLD', s.hold_count], ['MONITOR', s.monitor_count], ['REORDER', s.reorder_alerts],
    ['STOCKOUT', s.stockout_count], ['OVERSTOCK', s.overstock_count], ['DEAD STOCK', s.dead_stock_count]]
    .map(([name, value]) => ({ name, value: Number(value) })).filter((x) => x.value > 0) : [];

  return (
    <>
      <Loading s={sum} />
      {s && (
        <div className="grid stats">
          <Stat label="Total Products" value={num(s.total_products)} />
          <Stat label="Units in Stock" value={num(s.total_stock)} />
          <Stat label="Total Sales Revenue" value={money(s.total_revenue)} sub={`${num(s.total_units_sold)} units sold`} />
          <Stat label="Stockouts" value={num(s.stockout_count)} color={STATUS_COLORS.STOCKOUT} />
          <Stat label="Reorder Alerts" value={num(s.reorder_alerts)} color={STATUS_COLORS.REORDER} />
          <Stat label="Overstock" value={num(s.overstock_count)} color={STATUS_COLORS.OVERSTOCK} />
          <Stat label="Dead Stock" value={num(s.dead_stock_count)} color={STATUS_COLORS['DEAD STOCK']} />
          <Stat label="Pending POs" value={num(s.pending_orders)} />
        </div>
      )}

      <div className="grid two">
        <Card title="Sales trend — daily units & 7-day moving average">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend.data || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="sale_date" tickFormatter={(d) => d.slice(5)} minTickGap={30} fontSize={11} />
              <YAxis fontSize={11} /><Tooltip />
              <Legend />
              <Line type="monotone" dataKey="units" name="Daily units" stroke="#93c5fd" dot={false} strokeWidth={1.5} />
              <Line type="monotone" dataKey="ma7" name="7-day MA" stroke="#1d4ed8" dot={false} strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Top-selling products (units, last 90 days)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={top.data || []} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis type="number" fontSize={11} />
              <YAxis type="category" dataKey="product_name" width={130} fontSize={11} />
              <Tooltip />
              <Bar dataKey="units_sold" name="Units sold" fill="#2563eb" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Category-wise inventory (units)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={cat.data || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="category_name" fontSize={11} interval={0} /><YAxis fontSize={11} /><Tooltip />
              <Bar dataKey="stock" name="Units in stock" radius={[4, 4, 0, 0]}>
                {(cat.data || []).map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Demand growth / decline (last 30 vs previous 30 days, %)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={growthChart} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis type="number" fontSize={11} />
              <YAxis type="category" dataKey="name" width={130} fontSize={11} />
              <Tooltip />
              <Bar dataKey="growth" name="Growth %" radius={4}>
                {growthChart.map((d, i) => <Cell key={i} fill={d.growth >= 0 ? '#16a34a' : '#dc2626'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Inventory health">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={statusPie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} label={(e) => e.value}>
                {statusPie.map((d) => <Cell key={d.name} fill={STATUS_COLORS[d.name]} />)}
              </Pie>
              <Tooltip /><Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>
        <Card title="🚨 Alerts requiring attention" right={<button className="btn ghost sm" onClick={() => go('recommendations')}>Open advice →</button>}>
          <Loading s={alerts} />
          <div className="alerts">
            {(alerts.data || []).slice(0, 9).map((a) => (
              <div key={a.product_id} className="alert-row" onClick={() => go('analytics', { productId: a.product_id })}>
                <div><b>{a.product_name}</b><div className="muted sm">stock {a.available_quantity} · reorder point {num(a.reorder_point, 0)}</div></div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
