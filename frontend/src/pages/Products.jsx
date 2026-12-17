import React, { useState, useContext } from 'react';
import { api } from '../api.js';
import { useApi, DataCtx, Card, Loading, toast, money } from '../components/ui.jsx';

const EMPTY = { product_name: '', category_id: '', supplier_id: '', unit_price: '', lead_time_days: '' };

export default function Products({ go }) {
  const { bump } = useContext(DataCtx);
  const prods = useApi('/products');
  const cats = useApi('/categories');
  const sups = useApi('/suppliers');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [form, setForm] = useState(null);   // null = closed
  const [editId, setEditId] = useState(null);
  const [detail, setDetail] = useState(null);

  const rows = (prods.data || []).filter((p) => p.product_name.toLowerCase().includes(q.toLowerCase()) && (!cat || String(p.category_id) === cat));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    const body = { product_name: form.product_name, category_id: Number(form.category_id), supplier_id: Number(form.supplier_id),
      unit_price: Number(form.unit_price), lead_time_days: Number(form.lead_time_days) };
    try {
      if (editId) await api.put('/products/' + editId, body); else await api.post('/products', body);
      toast(editId ? 'Product updated' : 'Product added'); setForm(null); setEditId(null); bump();
    } catch (err) { toast(err.message, 'err'); }
  }
  async function remove(p) {
    if (!confirm(`Delete "${p.product_name}"?`)) return;
    try { await api.del('/products/' + p.product_id); toast('Product deleted'); bump(); } catch (err) { toast(err.message, 'err'); }
  }
  const edit = (p) => { setEditId(p.product_id); setForm({ product_name: p.product_name, category_id: p.category_id, supplier_id: p.supplier_id, unit_price: p.unit_price, lead_time_days: p.lead_time_days }); };

  return (
    <>
      <Card title="Products" right={<button className="btn" onClick={() => { setEditId(null); setForm({ ...EMPTY }); }}>+ Add product</button>}>
        <div className="row gap">
          <input className="input" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>{(cats.data || []).map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
          </select>
        </div>
        <Loading s={prods} />
        <div className="scroll"><table className="tbl hover">
          <thead><tr><th>ID</th><th>Name</th><th>Category</th><th>Supplier</th><th className="r">Price</th><th className="r">Lead time</th><th className="r">Stock</th><th /></tr></thead>
          <tbody>{rows.map((p) => (
            <tr key={p.product_id} onClick={() => setDetail(p)}>
              <td>{p.product_id}</td><td><b>{p.product_name}</b></td><td>{p.category_name}</td><td>{p.supplier_name}</td>
              <td className="r">{money(p.unit_price)}</td><td className="r">{p.lead_time_days} d</td><td className="r">{p.available_quantity}</td>
              <td className="r" onClick={(e) => e.stopPropagation()}>
                <button className="btn ghost sm" onClick={() => edit(p)}>Edit</button> <button className="btn danger sm" onClick={() => remove(p)}>Delete</button>
              </td>
            </tr>))}</tbody>
        </table></div>
      </Card>

      {detail && (
        <div className="modal" onClick={() => setDetail(null)}><div className="modal-b" onClick={(e) => e.stopPropagation()}>
          <h3>{detail.product_name}</h3>
          <dl className="dl">
            <dt>Category</dt><dd>{detail.category_name}</dd><dt>Supplier</dt><dd>{detail.supplier_name}</dd>
            <dt>Unit price</dt><dd>{money(detail.unit_price)}</dd><dt>Lead time</dt><dd>{detail.lead_time_days} days</dd>
            <dt>Available / reserved</dt><dd>{detail.available_quantity} / {detail.reserved_quantity}</dd><dt>Created</dt><dd>{String(detail.created_at).slice(0, 10)}</dd>
          </dl>
          <div className="row gap"><button className="btn" onClick={() => go('analytics', { productId: detail.product_id })}>Open demand analysis</button>
            <button className="btn ghost" onClick={() => setDetail(null)}>Close</button></div>
        </div></div>
      )}

      {form && (
        <div className="modal" onClick={() => setForm(null)}><form className="modal-b" onClick={(e) => e.stopPropagation()} onSubmit={save}>
          <h3>{editId ? 'Edit product' : 'Add product'}</h3>
          <label>Name<input className="input" required value={form.product_name} onChange={set('product_name')} /></label>
          <label>Category<select className="input" required value={form.category_id} onChange={set('category_id')}><option value="">Select…</option>
            {(cats.data || []).map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}</select></label>
          <label>Supplier<select className="input" required value={form.supplier_id} onChange={set('supplier_id')}><option value="">Select…</option>
            {(sups.data || []).map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name}</option>)}</select></label>
          <label>Unit price (₹)<input className="input" type="number" min="0" step="0.01" required value={form.unit_price} onChange={set('unit_price')} /></label>
          <label>Lead time (days)<input className="input" type="number" min="1" required value={form.lead_time_days} onChange={set('lead_time_days')} /></label>
          <div className="row gap"><button className="btn">Save</button><button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button></div>
        </form></div>
      )}
    </>
  );
}
