import React, { useState, useRef, useEffect } from 'react';
import { api } from '../api.js';

const SUGGEST = ['Which products need reorder?', 'Show dead stock', 'Top selling products', 'Pending purchase orders', 'How is reorder point calculated?'];

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState([{ from: 'bot', text: "Hi! I'm your Inventory Assistant 🤖. Ask me about stock, reorder points, suppliers or purchase orders." }]);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, open]);

  async function send(message) {
    const m = (message ?? text).trim();
    if (!m || busy) return;
    setText(''); setBusy(true);
    setMsgs((l) => [...l, { from: 'me', text: m }]);
    try {
      const r = await api.post('/chat', { message: m });
      setMsgs((l) => [...l, { from: 'bot', text: r.reply }]);
    } catch (e) {
      setMsgs((l) => [...l, { from: 'bot', text: '⚠ ' + e.message }]);
    }
    setBusy(false);
  }

  return (
    <>
      {!open && <button className="chat-fab" onClick={() => setOpen(true)} title="Ask the assistant">💬</button>}
      {open && (
        <div className="chat">
          <div className="chat-h"><b>🤖 Inventory Assistant</b><button onClick={() => setOpen(false)}>✕</button></div>
          <div className="chat-b">
            {msgs.map((m, i) => <div key={i} className={'msg ' + m.from}>{m.text}</div>)}
            {busy && <div className="msg bot">…</div>}
            <div ref={end} />
          </div>
          <div className="chips">{SUGGEST.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
          <form className="chat-f" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask e.g. “stock of Wireless Mouse”" />
            <button className="btn" disabled={busy}>Send</button>
          </form>
        </div>
      )}
    </>
  );
}
