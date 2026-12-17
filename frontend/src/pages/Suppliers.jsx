import React, { useState, useContext } from 'react';
import { api } from '../api.js';
import { useApi, DataCtx, Card, Loading, toast } from '../components/ui.jsx';

export default function Suppliers() {
  const { bump } = useContext(DataCtx);
  const sups = useApi('/suppliers');
  const [f, setF] = useState({ supplier_name: '', contact_details: '', average_lead_time: '', reliability_score: '90' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function add(e) {
    e.preventDefault();
    try {
      await api.post('/suppliers', { ...f, average_lead_time: Number(f.average_lead_time), reliability_score: Number(f.reliability_score) });
      toast('Supplier added'); setF({ supplier_name: '', contact_details: '', average_lead_time: '', reliability_score: '90' }); bump();
    } catch (err) { toast(err.message, 'err'); }
  }

  return (
    <div className="grid two wide-left">
      <Card title="Suppliers & lead times">
        <Loading s={sups} />
        <div className="scroll"><table className="tbl">
          <thead><tr><th>Supplier</th><th>Contact</th><th className="r">Lead time</th><th className="r">Reliability</th><th>Products supplied</th></tr></thead>
          <tbody>{(sups.data || []).map((s) => (
            <tr key={s.supplier_id}><td><b>{s.supplier_name}</b></td><td className="sm">{s.contact_details}</td><td className="r">{s.average_lead_time} d</td>
              <td className="r">{s.reliability_score}%</td><td className="sm">{s.products || <span className="muted">none</span>}</td></tr>))}</tbody>
        </table></div>
      </Card>
      <Card title="Add supplier">
        <form className="form" onSubmit={add}>
          <label>Name<input className="input" required value={f.supplier_name} onChange={set('supplier_name')} /></label>
          <label>Contact<input className="input" value={f.contact_details} onChange={set('contact_details')} /></label>
          <label>Average lead time (days)<input className="input" type="number" min="1" required value={f.average_lead_time} onChange={set('average_lead_time')} /></label>
          <label>Reliability (%)<input className="input" type="number" min="0" max="100" value={f.reliability_score} onChange={set('reliability_score')} /></label>
          <button className="btn">Add supplier</button>
        </form>
      </Card>
    </div>
  );
}
