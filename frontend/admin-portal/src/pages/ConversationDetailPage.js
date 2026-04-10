import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { conversationApi, customerApi, ticketApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const CHANNEL_META = {
  WEBCHAT: { icon: '🌐', label: 'Webchat', badge: 'badge-webchat' },
  FACEBOOK: { icon: '📘', label: 'Facebook', badge: 'badge-facebook' },
  ZALO: { icon: '💬', label: 'Zalo', badge: 'badge-zalo' },
  EMAIL: { icon: '📧', label: 'Email', badge: 'badge-email' },
  SMS: { icon: '📱', label: 'SMS', badge: 'badge-sms' },
};

function shortId(value) {
  if (!value) return '—';
  return String(value).slice(0, 8);
}

function formatDateTime(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return value;
  }
}

function StatusBadge({ status }) {
  const cls = {
    OPEN: 'badge-open',
    CLOSED: 'badge-closed',
    BOT_HANDLING: 'badge-bot_handling',
    AGENT_HANDLING: 'badge-agent_handling',
  };
  const lbl = {
    OPEN: 'Mở',
    CLOSED: 'Đóng',
    BOT_HANDLING: 'Bot xử lý',
    AGENT_HANDLING: 'Agent xử lý',
  };
  return <span className={`badge ${cls[status] || 'badge-open'}`}>{lbl[status] || status}</span>;
}

function MessageBubble({ msg }) {
  const senderType = String(msg.senderType || 'CUSTOMER').toLowerCase();
  const bubbleType =
    senderType === 'agent'
      ? 'agent'
      : senderType === 'bot'
        ? 'bot'
        : senderType === 'system'
          ? 'system'
          : 'customer';

  const senderLabel =
    bubbleType === 'agent'
      ? '👤 Agent'
      : bubbleType === 'bot'
        ? '🤖 Bot'
        : bubbleType === 'system'
          ? '⚙️ Hệ thống'
          : '🙋 Khách hàng';

  return (
    <div className={`message-bubble ${bubbleType}`}>
      <div className="bubble-content">{msg.content}</div>
      <div className="bubble-meta">
        {senderLabel} · {formatDateTime(msg.sentAt)}
      </div>
    </div>
  );
}

function Toast({ toast, onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3500);
    return () => clearTimeout(timer);
  }, [onClose, toast]);

  if (!toast) return null;
  return <div className={`toast toast-${toast.type}`}>{toast.message}</div>;
}

export default function ConversationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [customerChannels, setCustomerChannels] = useState([]);
  const [relatedChannelData, setRelatedChannelData] = useState({});
  const [activeViewChannel, setActiveViewChannel] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadingChannel, setLoadingChannel] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM',
  });
  const [toast, setToast] = useState(null);

  const bottomRef = useRef(null);

  const loadConversation = useCallback(async () => {
    setLoading(true);
    try {
      const [convRes, msgRes] = await Promise.all([
        conversationApi.getById(id),
        conversationApi.getMessages(id),
      ]);

      const conversation = convRes.data;
      setConv(conversation);
      setMessages(msgRes.data || []);
      setActiveViewChannel((prev) => prev || conversation?.channelType || null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadConversation();
    const interval = setInterval(loadConversation, 5000);
    return () => clearInterval(interval);
  }, [loadConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const loadCustomer = async () => {
      if (!conv?.customerId) return;

      try {
        const res = await customerApi.getById(conv.customerId);
        const customerData = res.data || {};
        setCustomer(customerData);
        setCustomerChannels(customerData.channels || []);
      } catch {
        setCustomer(null);
        setCustomerChannels([]);
      }
    };

    loadCustomer();
  }, [conv?.customerId]);

  const handleSelectChannel = async (channelType) => {
    setActiveViewChannel(channelType);

    if (!conv || channelType === conv.channelType || relatedChannelData[channelType]) {
      return;
    }

    setLoadingChannel(true);
    try {
      const res = await conversationApi.getAll({ page: 0, size: 200 });
      const allConversations = res.data?.content || [];
      const matchedConversation = allConversations.find(
        (item) =>
          String(item.customerId) === String(conv.customerId) &&
          item.channelType === channelType
      );

      if (matchedConversation) {
        const msgRes = await conversationApi.getMessages(matchedConversation.id);
        setRelatedChannelData((prev) => ({
          ...prev,
          [channelType]: {
            conversation: matchedConversation,
            messages: msgRes.data || [],
          },
        }));
      } else {
        setRelatedChannelData((prev) => ({
          ...prev,
          [channelType]: {
            conversation: null,
            messages: [],
          },
        }));
      }
    } catch {
      setRelatedChannelData((prev) => ({
        ...prev,
        [channelType]: {
          conversation: null,
          messages: [],
        },
      }));
    } finally {
      setLoadingChannel(false);
    }
  };

  const visibleConversation =
    activeViewChannel === conv?.channelType
      ? conv
      : relatedChannelData[activeViewChannel]?.conversation || null;

  const visibleMessages =
    activeViewChannel === conv?.channelType
      ? messages
      : relatedChannelData[activeViewChannel]?.messages || [];

  const isReadonlyChannel = activeViewChannel && activeViewChannel !== conv?.channelType;
  const channelMeta = CHANNEL_META[visibleConversation?.channelType || conv?.channelType] || {
    icon: '💬',
    label: visibleConversation?.channelType || conv?.channelType || 'Conversation',
    badge: 'badge-open',
  };

  const relatedChannelList = useMemo(() => {
    if (customerChannels.length > 0) return customerChannels;
    return conv?.channelType ? [{ id: conv.channelType, channelType: conv.channelType }] : [];
  }, [customerChannels, conv?.channelType]);

  const send = async () => {
    if (!input.trim() || sending || !conv) return;

    setSending(true);
    try {
      await conversationApi.sendMessage(id, {
        content: input.trim(),
        senderType: 'AGENT',
        senderId: user?.id,
        messageType: 'TEXT',
      });

      setInput('');
      await loadConversation();
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const closeConversation = async () => {
    await conversationApi.updateStatus(id, 'CLOSED');
    setConv((prev) => ({ ...prev, status: 'CLOSED' }));
    setToast({ type: 'success', message: 'Hội thoại đã được đóng.' });
  };

  const createTicket = async () => {
    if (!ticketForm.title.trim()) return;

    try {
      await ticketApi.create({
        ...ticketForm,
        customerId: conv?.customerId,
        conversationId: id,
        createdBy: user?.id,
      });

      setShowTicketModal(false);
      setTicketForm({ title: '', description: '', priority: 'MEDIUM' });
      setToast({ type: 'success', message: 'Tạo ticket thành công.' });
    } catch {
      setToast({ type: 'error', message: 'Tạo ticket thất bại, vui lòng thử lại.' });
    }
  };

  return (
    <>
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="topbar">
        <h1>Workspace hội thoại</h1>
        <div className="topbar-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/conversations')}>
            ← Quay lại queue
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowTicketModal(true)}>
            🎫 Tạo ticket
          </button>
          {conv?.status !== 'CLOSED' && (
            <button className="btn btn-danger btn-sm" onClick={closeConversation}>
              Đóng hội thoại
            </button>
          )}
        </div>
      </div>

      <div className="page-content">
        {loading ? (
          <div className="spinner" />
        ) : (
          <div className="detail-shell">
            <div className="detail-main card">
              <div className="chat-header">
                <div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className={`badge ${channelMeta.badge}`}>
                      {channelMeta.icon} {channelMeta.label}
                    </span>
                    {conv?.status && <StatusBadge status={conv.status} />}
                  </div>

                  <div style={{ marginTop: 12 }}>
                    <div className="queue-item-name">
                      {customer?.fullName || conv?.customerName || `Khách #${shortId(conv?.customerId || conv?.id)}`}
                    </div>
                    <div className="queue-item-meta">
                      {visibleConversation?.subject || conv?.subject || 'Chưa có tiêu đề hội thoại'}
                    </div>
                  </div>
                </div>

                <div className="subtle-text">
                  Mã hội thoại #{shortId(visibleConversation?.id || conv?.id)}
                </div>
              </div>

              {relatedChannelList.length > 1 && (
                <div className="channel-switcher">
                  {relatedChannelList.map((channel) => {
                    const meta = CHANNEL_META[channel.channelType] || {
                      icon: '💬',
                      label: channel.channelType,
                    };

                    const isActive = activeViewChannel === channel.channelType;
                    return (
                      <button
                        key={channel.id || channel.channelType}
                        className={`channel-tab ${isActive ? 'active' : ''}`}
                        onClick={() => handleSelectChannel(channel.channelType)}
                      >
                        {meta.icon} {meta.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {isReadonlyChannel && (
                <div className="alert alert-info" style={{ margin: '16px 18px 0' }}>
                  Bạn đang xem lịch sử ở kênh <strong>{activeViewChannel}</strong>. Đây là chế độ chỉ đọc.
                </div>
              )}

              <div className="chat-messages">
                {loadingChannel ? (
                  <div className="empty-state">
                    <p>Đang tải lịch sử kênh…</p>
                  </div>
                ) : visibleMessages.length === 0 ? (
                  <div className="empty-state">
                    <p>
                      {isReadonlyChannel
                        ? `Khách hàng chưa có hội thoại nào trên kênh ${activeViewChannel}.`
                        : 'Chưa có tin nhắn nào trong hội thoại này.'}
                    </p>
                  </div>
                ) : (
                  visibleMessages.map((msg) => <MessageBubble key={msg.id} msg={msg} />)
                )}

                {!isReadonlyChannel && <div ref={bottomRef} />}
              </div>

              {!isReadonlyChannel && conv?.status !== 'CLOSED' ? (
                <div className="chat-input-area">
                  <textarea
                    rows={2}
                    placeholder="Nhập phản hồi… Enter để gửi, Shift + Enter để xuống dòng"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={sending}
                  />
                  <button className="btn btn-primary" onClick={send} disabled={!input.trim() || sending}>
                    {sending ? 'Đang gửi…' : 'Gửi'}
                  </button>
                </div>
              ) : (
                <div className="composer-hint">
                  {isReadonlyChannel
                    ? 'Bạn đang ở chế độ xem lịch sử kênh khác.'
                    : 'Hội thoại đã đóng, không thể gửi thêm tin nhắn.'}
                </div>
              )}
            </div>

            <aside className="detail-side">
              <div className="panel-card">
                <div className="panel-title">Ngữ cảnh hội thoại</div>
                <div className="info-list">
                  <div className="info-row">
                    <span>Khách hàng</span>
                    <strong>{customer?.fullName || conv?.customerName || `#${shortId(conv?.customerId)}`}</strong>
                  </div>
                  <div className="info-row">
                    <span>Customer ID</span>
                    <strong>{conv?.customerId || '—'}</strong>
                  </div>
                  <div className="info-row">
                    <span>Agent phụ trách</span>
                    <strong>{conv?.assignedUserId ? `#${shortId(conv.assignedUserId)}` : 'Chưa phân công'}</strong>
                  </div>
                  <div className="info-row">
                    <span>Trạng thái</span>
                    <strong>{conv?.status || '—'}</strong>
                  </div>
                  <div className="info-row">
                    <span>Cập nhật gần nhất</span>
                    <strong>{formatDateTime(conv?.lastMessageAt)}</strong>
                  </div>
                  <div className="info-row">
                    <span>Số tin nhắn</span>
                    <strong>{messages.length}</strong>
                  </div>
                </div>
              </div>

              <div className="panel-card">
                <div className="panel-title">Kênh liên kết</div>
                <div className="channel-chip-list">
                  {relatedChannelList.map((channel) => {
                    const meta = CHANNEL_META[channel.channelType] || {
                      icon: '💬',
                      label: channel.channelType,
                    };
                    return (
                      <span key={channel.id || channel.channelType} className="channel-chip">
                        {meta.icon} {meta.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="panel-card">
                <div className="panel-title">Quick actions</div>
                <div className="quick-actions">
                  <button className="btn btn-primary" onClick={() => setShowTicketModal(true)}>
                    Tạo ticket từ hội thoại này
                  </button>
                  {isReadonlyChannel && (
                    <button className="btn btn-secondary" onClick={() => setActiveViewChannel(conv?.channelType)}>
                      Quay về kênh chính
                    </button>
                  )}
                  {conv?.status !== 'CLOSED' && (
                    <button className="btn btn-danger" onClick={closeConversation}>
                      Đóng hội thoại
                    </button>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>

      {showTicketModal && (
        <div className="modal-overlay" onClick={() => setShowTicketModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🎫 Tạo ticket hỗ trợ</h3>
              <button className="modal-close" onClick={() => setShowTicketModal(false)}>×</button>
            </div>

            <div className="modal-body">
              <div className="alert alert-info">
                Gắn với hội thoại #{shortId(id)} · Khách hàng #{shortId(conv?.customerId)}
              </div>

              <div className="form-group">
                <label className="form-label">Tiêu đề *</label>
                <input
                  className="form-control"
                  value={ticketForm.title}
                  onChange={(e) => setTicketForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Ví dụ: Cần xác minh thanh toán"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Mô tả chi tiết</label>
                <textarea
                  className="form-control"
                  rows={4}
                  value={ticketForm.description}
                  onChange={(e) => setTicketForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Ghi rõ vấn đề cần chuyển tiếp hoặc xử lý…"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Mức độ ưu tiên</label>
                <select
                  className="form-control"
                  value={ticketForm.priority}
                  onChange={(e) => setTicketForm((prev) => ({ ...prev, priority: e.target.value }))}
                >
                  <option value="LOW">🟢 Thấp</option>
                  <option value="MEDIUM">🟡 Trung bình</option>
                  <option value="HIGH">🟠 Cao</option>
                  <option value="URGENT">🔴 Khẩn cấp</option>
                </select>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowTicketModal(false)}>Hủy</button>
              <button className="btn btn-primary" onClick={createTicket} disabled={!ticketForm.title.trim()}>
                Tạo ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}