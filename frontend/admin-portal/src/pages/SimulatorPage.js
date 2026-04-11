import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const CHANNELS = [
  {
    key: 'WEBCHAT', icon: '🌐', label: 'Webchat', color: '#2563eb',
    endpoint: '/mock/webchat/message',
    description: 'Widget chat nhúng website. Khách truy cập và nhắn trực tiếp.',
    buildPayload: (sid, name, msg) => ({ sessionId: sid, senderName: name, message: msg }),
  },
  {
    key: 'ZALO', icon: '💬', label: 'Zalo OA', color: '#0068ff',
    endpoint: '/mock/zalo/webhook',
    description: 'Mô phỏng tin nhắn từ Zalo OA (chưa kết nối thật).',
    buildPayload: (sid, name, msg) => ({ senderId: sid, senderName: name, message: msg }),
  },
  {
    key: 'SMS', icon: '📱', label: 'SMS', color: '#10b981',
    endpoint: '/api/sms/receive',
    description: 'Mô phỏng khách gửi SMS vào số hotline (mock).',
    buildPayload: (sid, name, msg) => ({ from: sid, senderName: name, body: msg }),
  },
];

function ChatSimulator({ channel, onConversationCreated }) {
  const [name, setName]         = useState('');
  const [sessionId]             = useState(() => `${channel.key.toLowerCase()}_${Date.now()}`);
  const [messages, setMessages] = useState([]);
  const [input, setInput]       = useState('');
  const [sending, setSending]   = useState(false);
  const [convId, setConvId]     = useState(null);
  const [started, setStarted]   = useState(false);
  const bottomRef               = useRef(null);
  const pollRef                 = useRef(null);

  const pollReplies = useCallback(async (cid) => {
    if (!cid) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/conversations/${cid}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const replies = (Array.isArray(data) ? data : []).filter(
        m => m.senderType === 'BOT' || m.senderType === 'AGENT'
      );
      setMessages(prev => {
        const existingIds = new Set(prev.map(m => m.id));
        const newOnes = replies.filter(m => !existingIds.has(m.id));
        if (!newOnes.length) return prev;
        return [...prev, ...newOnes.map(m => ({
          id: m.id, from: m.senderType === 'BOT' ? 'bot' : 'agent',
          text: m.content,
          time: m.sentAt ? new Date(m.sentAt).toLocaleTimeString('vi-VN') : '',
        }))];
      });
    } catch {}
  }, []);

  useEffect(() => {
    if (convId) pollRef.current = setInterval(() => pollReplies(convId), 3000);
    return () => clearInterval(pollRef.current);
  }, [convId, pollReplies]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    if (!name.trim()) { alert('Vui lòng nhập tên khách hàng trước'); return; }
    setSending(true);
    setStarted(true);
    const tempId = `temp_${Date.now()}`;
    setMessages(prev => [...prev, { id: tempId, from: 'customer', text, time: new Date().toLocaleTimeString('vi-VN') }]);
    setInput('');
    try {
      const token = localStorage.getItem('token');
      const payload = channel.buildPayload(sessionId, name.trim(), text);
      const res = await fetch(channel.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      const newConvId = data?.conversation?.id || data?.id || data?.conversationId || null;
      if (newConvId && !convId) {
        setConvId(newConvId);
        onConversationCreated?.(newConvId, channel.key, name.trim());
      }
      setTimeout(() => pollReplies(newConvId || convId), 1500);
    } catch (e) {
      setMessages(prev => [...prev, { id: `err_${Date.now()}`, from: 'system', text: `Lỗi: ${e.message}`, time: '' }]);
    } finally { setSending(false); }
  };

  const handleKey = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  return (
    <div style={{ border: `2px solid ${channel.color}33`, borderRadius: 16, overflow: 'hidden', background: '#fff', boxShadow: `0 8px 24px ${channel.color}15`, display: 'flex', flexDirection: 'column', height: 480 }}>
      <div style={{ background: channel.color, color: '#fff', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 20 }}>{channel.icon}</span>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{channel.label}</div>
          <div style={{ fontSize: 11, opacity: .8 }}>{channel.description}</div>
        </div>
        {convId && <span style={{ marginLeft: 'auto', background: 'rgba(255,255,255,.2)', borderRadius: 20, padding: '2px 10px', fontSize: 11 }}>#{convId.slice(0, 8)}</span>}
      </div>

      {!started && (
        <div style={{ padding: '10px 12px', borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
          <input className="form-control" placeholder="Tên khách hàng (bắt buộc)" value={name} onChange={e => setName(e.target.value)} style={{ fontSize: 13 }} />
        </div>
      )}

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {messages.length === 0 && <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, marginTop: 40 }}>{channel.icon} Nhập tin nhắn để bắt đầu mô phỏng</div>}
        {messages.map(m => (
          <div key={m.id} style={{ display: 'flex', justifyContent: m.from === 'customer' ? 'flex-end' : 'flex-start' }}>
            <div style={{ maxWidth: '75%', padding: '8px 12px', borderRadius: m.from === 'customer' ? '16px 16px 4px 16px' : '16px 16px 16px 4px', background: m.from === 'customer' ? channel.color : m.from === 'bot' ? '#f59e0b' : m.from === 'agent' ? '#2563eb' : '#fee2e2', color: m.from === 'system' ? '#dc2626' : '#fff', fontSize: 13, lineHeight: 1.5 }}>
              {m.from !== 'customer' && <div style={{ fontSize: 10, opacity: .7, marginBottom: 2 }}>{m.from === 'bot' ? '🤖 Bot' : m.from === 'agent' ? '👤 Agent' : '⚠️'}</div>}
              {m.text}
              {m.time && <div style={{ fontSize: 10, opacity: .6, marginTop: 2, textAlign: 'right' }}>{m.time}</div>}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{ padding: '10px 12px', borderTop: '1px solid #e2e8f0', display: 'flex', gap: 8, background: '#fff' }}>
        <textarea rows={1} style={{ flex: 1, resize: 'none', border: '1px solid #e2e8f0', borderRadius: 10, padding: '8px 12px', fontSize: 13, outline: 'none', fontFamily: 'inherit' }}
          placeholder={`Nhắn tin qua ${channel.label}…`} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKey} disabled={sending} />
        <button onClick={send} disabled={!input.trim() || sending}
          style={{ background: channel.color, color: '#fff', border: 'none', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 600, opacity: (!input.trim() || sending) ? .5 : 1 }}>
          {sending ? '…' : '▶'}
        </button>
      </div>
    </div>
  );
}

export default function SimulatorPage() {
  const navigate = useNavigate();
  const [createdConvs, setCreatedConvs] = useState([]);

  const handleConvCreated = (convId, channelKey, name) => {
    setCreatedConvs(prev => {
      if (prev.find(c => c.convId === convId)) return prev;
      return [{ convId, channelKey, name, time: new Date().toLocaleTimeString('vi-VN') }, ...prev].slice(0, 10);
    });
  };

  return (
    <>
      <div className="topbar">
        <h1>🔌 Mô phỏng kênh</h1>
        <div className="topbar-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/conversations')}>→ Xem hội thoại</button>
        </div>
      </div>
      <div className="page-content">
        <div style={{ padding: '12px 16px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, fontSize: 13, color: '#1d4ed8', marginBottom: 20, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <span style={{ fontSize: 18, flexShrink: 0 }}>ℹ️</span>
          <div>
            <strong>Facebook Messenger</strong> và <strong>Email</strong> đã kết nối thật — dùng trực tiếp.
            Trang này mô phỏng <strong>Webchat, Zalo OA, SMS</strong> (chưa kết nối thật).
            Bot sẽ tự trả lời nếu khớp FAQ. Mỗi phiên chat dùng Session ID riêng nên không tạo trùng khách hàng.
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20, marginBottom: 24 }}>
          {CHANNELS.map(ch => (
            <ChatSimulator key={ch.key} channel={ch} onConversationCreated={handleConvCreated} />
          ))}
        </div>

        {createdConvs.length > 0 && (
          <div className="card">
            <div className="card-header"><h3>📋 Hội thoại vừa tạo</h3></div>
            <div className="table-container">
              <table>
                <thead><tr><th>Kênh</th><th>Khách hàng</th><th>Mã hội thoại</th><th>Giờ</th><th></th></tr></thead>
                <tbody>
                  {createdConvs.map(c => (
                    <tr key={c.convId}>
                      <td><span className={`badge badge-${c.channelKey.toLowerCase()}`}>{CHANNELS.find(ch => ch.key === c.channelKey)?.icon} {c.channelKey}</span></td>
                      <td style={{ fontWeight: 500 }}>{c.name}</td>
                      <td style={{ fontSize: 12, color: '#64748b', fontFamily: 'monospace' }}>#{c.convId.slice(0, 8)}</td>
                      <td style={{ fontSize: 12, color: '#94a3b8' }}>{c.time}</td>
                      <td><button className="btn btn-primary btn-sm" onClick={() => navigate(`/conversations/${c.convId}`)}>Xem →</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}