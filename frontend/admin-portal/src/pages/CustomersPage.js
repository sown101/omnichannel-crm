import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { customerApi, conversationApi } from '../services/api';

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

function CustomerFormModal({ open, onClose, onSaved, editingCustomer }) {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    source: 'WEBCHAT',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingCustomer) {
      setForm({
        fullName: editingCustomer.fullName || '',
        email: editingCustomer.email || '',
        phone: editingCustomer.phone || '',
        source: editingCustomer.source || 'WEBCHAT',
      });
    } else {
      setForm({
        fullName: '',
        email: '',
        phone: '',
        source: 'WEBCHAT',
      });
    }
  }, [editingCustomer, open]);

  if (!open) return null;

  const save = async () => {
    if (!form.fullName.trim()) return;
    setSaving(true);
    try {
      if (editingCustomer) {
        await customerApi.update(editingCustomer.id, {
          fullName: form.fullName,
          email: form.email || null,
          phone: form.phone || null,
        });
      } else {
        await customerApi.create({
          fullName: form.fullName,
          email: form.email || null,
          phone: form.phone || null,
          source: form.source,
        });
      }
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{editingCustomer ? '✏️ Chỉnh sửa khách hàng' : '➕ Tạo khách hàng mới'}</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Họ tên *</label>
            <input
              className="form-control"
              value={form.fullName}
              onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
              placeholder="Ví dụ: Nguyễn Minh Anh"
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                className="form-control"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="name@email.com"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Số điện thoại</label>
              <input
                className="form-control"
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="098..."
              />
            </div>
          </div>

          {!editingCustomer && (
            <div className="form-group">
              <label className="form-label">Nguồn</label>
              <select
                className="form-control"
                value={form.source}
                onChange={(e) => setForm((prev) => ({ ...prev, source: e.target.value }))}
              >
                <option value="WEBCHAT">🌐 Webchat</option>
                <option value="FACEBOOK">📘 Facebook</option>
                <option value="ZALO">💬 Zalo</option>
                <option value="EMAIL">📧 Email</option>
                <option value="SMS">📱 SMS</option>
              </select>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={save} disabled={saving || !form.fullName.trim()}>
            {saving ? 'Đang lưu…' : editingCustomer ? 'Lưu thay đổi' : 'Tạo khách hàng'}
          </button>
        </div>
      </div>
    </div>
  );
}

function SendMessageModal({ open, customer, onClose, onSent }) {
  const [message, setMessage] = useState('');
  const [channelType, setChannelType] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setMessage('');
    setChannelType(customer?.channels?.[0]?.channelType || '');
  }, [customer, open]);

  if (!open || !customer) return null;

  const channels = customer.channels || [];

  const send = async () => {
    if (!message.trim() || !channelType) return;
    const selectedChannel = channels.find((item) => item.channelType === channelType);
    if (!selectedChannel) return;

    setSending(true);
    try {
      await fetch('/api/integrations/route', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          channelType: selectedChannel.channelType,
          externalUserId: selectedChannel.externalUserId,
          senderName: 'OmniCRM',
          content: message.trim(),
          messageType: 'TEXT',
          direction: 'OUTBOUND',
        }),
      });

      onSent?.();
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>📤 Nhắn tin chủ động</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <div className="alert alert-info">
            Gửi tới <strong>{customer.fullName}</strong>
          </div>

          {channels.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 0' }}>
              <p>Khách hàng này chưa có kênh liên kết để gửi tin.</p>
            </div>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">Kênh gửi</label>
                <select
                  className="form-control"
                  value={channelType}
                  onChange={(e) => setChannelType(e.target.value)}
                >
                  {channels.map((channel) => {
                    const meta = CHANNEL_META[channel.channelType] || {
                      icon: '💬',
                      label: channel.channelType,
                    };
                    return (
                      <option key={channel.id || channel.channelType} value={channel.channelType}>
                        {meta.icon} {meta.label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Nội dung</label>
                <textarea
                  className="form-control"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Nhập nội dung cần gửi cho khách hàng…"
                />
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          {channels.length > 0 && (
            <button
              className="btn btn-primary"
              onClick={send}
              disabled={sending || !message.trim() || !channelType}
            >
              {sending ? 'Đang gửi…' : 'Gửi tin nhắn'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function AddChannelModal({ customer, onClose, onAdded }) {
  const [channelType, setChannelType] = useState('EMAIL');
  const [externalUserId, setExternalUserId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const placeholders = {
    EMAIL: 'Địa chỉ email (vd: khach@gmail.com)',
    FACEBOOK: 'Facebook Sender ID (vd: 123456789)',
    ZALO: 'Zalo User ID',
    WEBCHAT: 'Session ID',
    SMS: 'Số điện thoại (vd: 0912345678)',
  };

  const labels = {
    EMAIL: 'Địa chỉ email',
    SMS: 'Số điện thoại',
    FACEBOOK: 'Facebook Sender ID',
    ZALO: 'Zalo User ID',
    WEBCHAT: 'Session ID',
  };

  const meta = CHANNEL_META[channelType] || {
    icon: '💬',
    label: channelType,
  };

  const save = async () => {
    if (!externalUserId.trim()) return;
    setSaving(true);
    setError('');

    try {
      const res = await fetch(`/api/customers/${customer.id}/link-channel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          channelType,
          externalUserId: externalUserId.trim(),
          externalUsername: externalUserId.trim(),
        }),
      });

      if (!res.ok) {
        throw new Error('Thêm kênh thất bại');
      }

      await onAdded?.();
      onClose();
    } catch (e) {
      setError(e.message || 'Thêm kênh thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>➕ Thêm kênh liên kết</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <div className="customer-channel-preview">
            <div className="customer-channel-preview-icon">{meta.icon}</div>
            <div>
              <div className="customer-channel-preview-title">{meta.label}</div>
              <div className="customer-channel-preview-subtitle">
                Liên kết thêm một điểm chạm mới cho khách hàng này.
              </div>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <div className="form-group">
            <label className="form-label">Loại kênh</label>
            <select
              className="form-control"
              value={channelType}
              onChange={(e) => setChannelType(e.target.value)}
            >
              <option value="EMAIL">📧 Email</option>
              <option value="FACEBOOK">📘 Facebook</option>
              <option value="ZALO">💬 Zalo</option>
              <option value="SMS">📱 SMS</option>
              <option value="WEBCHAT">🌐 Webchat</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">{labels[channelType] || 'ID người dùng'}</label>
            <input
              className="form-control"
              value={externalUserId}
              onChange={(e) => setExternalUserId(e.target.value)}
              placeholder={placeholders[channelType]}
            />
          </div>

          {channelType === 'FACEBOOK' && (
            <div className="customer-channel-tip">
              💡 Facebook Sender ID có thể lấy từ log incoming message hoặc từ Graph API Explorer.
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button
            className="btn btn-primary"
            onClick={save}
            disabled={!externalUserId.trim() || saving}
          >
            {saving ? 'Đang lưu…' : '✅ Thêm kênh'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CustomerDetailModal({
  open,
  customer,
  conversationSummary,
  onClose,
  onEdit,
  onDeleted,
  onOpenSend,
  onRefreshCustomer,
}) {
  const [deleting, setDeleting] = useState(false);
  const [showAddChannel, setShowAddChannel] = useState(false);
  const [refreshingChannels, setRefreshingChannels] = useState(false);

  if (!open || !customer) return null;

  const remove = async () => {
    setDeleting(true);
    try {
      await customerApi.delete(customer.id);
      onDeleted?.();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const handleChannelAdded = async () => {
    setRefreshingChannels(true);
    try {
      await onRefreshCustomer?.(customer.id);
    } finally {
      setRefreshingChannels(false);
      setShowAddChannel(false);
    }
  };

  const channels = customer.channels || [];

  return (
    <>
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div>
              <h3>👤 Hồ sơ khách hàng</h3>
              <div className="subtle-text" style={{ marginTop: 6 }}>
                ID #{shortId(customer.id)} · Tạo lúc {formatDateTime(customer.createdAt)}
              </div>
            </div>
            <button className="modal-close" onClick={onClose}>×</button>
          </div>

          <div className="modal-body">
            <div className="page-grid-two">
              <div className="panel-card">
                <div className="panel-title">Thông tin cơ bản</div>
                <div className="info-list">
                  <div className="info-row">
                    <span>Họ tên</span>
                    <strong>{customer.fullName || '—'}</strong>
                  </div>
                  <div className="info-row">
                    <span>Email</span>
                    <strong>{customer.email || '—'}</strong>
                  </div>
                  <div className="info-row">
                    <span>Số điện thoại</span>
                    <strong>{customer.phone || '—'}</strong>
                  </div>
                  <div className="info-row">
                    <span>Nguồn</span>
                    <strong>{customer.source || '—'}</strong>
                  </div>
                  <div className="info-row">
                    <span>Cập nhật gần nhất</span>
                    <strong>{formatDateTime(customer.updatedAt)}</strong>
                  </div>
                </div>
              </div>

              <div className="panel-card">
                <div className="panel-title">Dấu hiệu hoạt động</div>
                <div
                  className="summary-strip"
                  style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', marginBottom: 0 }}
                >
                  <div className="summary-pill">
                    <strong>{conversationSummary.count}</strong>
                    <span>hội thoại liên quan</span>
                  </div>
                  <div className="summary-pill">
                    <strong>{channels.length}</strong>
                    <span>kênh đã liên kết</span>
                  </div>
                  <div className="summary-pill">
                    <strong>{conversationSummary.open}</strong>
                    <span>luồng đang mở</span>
                  </div>
                  <div className="summary-pill">
                    <strong>{conversationSummary.lastAt ? formatDateTime(conversationSummary.lastAt) : '—'}</strong>
                    <span>lần tương tác gần nhất</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="panel-card" style={{ marginTop: 16 }}>
              <div className="customer-linked-header">
                <div>
                  <div className="panel-title" style={{ marginBottom: 4 }}>Kênh liên kết</div>
                  <div className="subtle-text">
                    {channels.length > 0
                      ? `${channels.length} kênh đang gắn với khách hàng này`
                      : 'Khách hàng này chưa có kênh liên kết nào'}
                  </div>
                </div>

                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowAddChannel(true)}
                >
                  + Thêm kênh
                </button>
              </div>

              {refreshingChannels ? (
                <div className="subtle-text" style={{ marginTop: 16 }}>Đang cập nhật danh sách kênh…</div>
              ) : channels.length === 0 ? (
                <div className="customer-linked-empty">
                  <div className="customer-linked-empty-icon">🔗</div>
                  <div className="customer-linked-empty-title">Chưa có kênh nào được liên kết</div>
                  <div className="customer-linked-empty-text">
                    Khách nhắn tin vào sẽ tự động được gắn kênh, hoặc bạn có thể bấm <strong>“+ Thêm kênh”</strong> để thêm thủ công.
                  </div>
                </div>
              ) : (
                <div className="customer-linked-list">
                  {channels.map((channel) => {
                    const meta = CHANNEL_META[channel.channelType] || {
                      icon: '💬',
                      label: channel.channelType,
                      badge: 'badge-open',
                    };

                    return (
                      <div
                        key={channel.id || `${channel.channelType}-${channel.externalUserId}`}
                        className="customer-linked-card"
                      >
                        <div className="customer-linked-main">
                          <div className="customer-linked-icon">{meta.icon}</div>

                          <div className="customer-linked-copy">
                            <div className="customer-linked-top">
                              <span className={`badge ${meta.badge}`}>{meta.label}</span>
                              <span className="customer-linked-id">
                                {channel.externalUsername || channel.externalUserId || 'Không có định danh'}
                              </span>
                            </div>

                            <div className="customer-linked-sub">
                              External ID: {channel.externalUserId || '—'}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button className="btn btn-danger" onClick={remove} disabled={deleting}>
              {deleting ? 'Đang xoá…' : 'Xoá mềm'}
            </button>
            <button className="btn btn-secondary" onClick={onEdit}>Chỉnh sửa</button>
            <button className="btn btn-primary" onClick={onOpenSend}>Nhắn tin chủ động</button>
          </div>
        </div>
      </div>

      {showAddChannel && (
        <AddChannelModal
          customer={customer}
          onClose={() => setShowAddChannel(false)}
          onAdded={handleChannelAdded}
        />
      )}
    </>
  );
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showSendModal, setShowSendModal] = useState(false);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [customerRes, conversationRes] = await Promise.allSettled([
        customerApi.getAll({
          page,
          size: 18,
          search: query.trim() || undefined,
        }),
        conversationApi.getAll({ page: 0, size: 300 }),
      ]);

      if (customerRes.status === 'fulfilled') {
        setCustomers(customerRes.value.data?.content || []);
        setTotalPages(customerRes.value.data?.totalPages || 0);
      }

      if (conversationRes.status === 'fulfilled') {
        setConversations(conversationRes.value.data?.content || []);
      }
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const visibleCustomers = useMemo(() => {
    return customers.filter((customer) => {
      const sourceOk = !sourceFilter || customer.source === sourceFilter;
      return sourceOk;
    });
  }, [customers, sourceFilter]);

  const summary = useMemo(() => {
    const sources = visibleCustomers.reduce((acc, customer) => {
      acc[customer.source || 'UNKNOWN'] = (acc[customer.source || 'UNKNOWN'] || 0) + 1;
      return acc;
    }, {});

    return {
      total: visibleCustomers.length,
      active: visibleCustomers.filter((c) => (c.channels || []).length > 0).length,
      emailKnown: visibleCustomers.filter((c) => !!c.email).length,
      topSource:
        Object.entries(sources).sort((a, b) => b[1] - a[1])[0]?.[0] || '—',
    };
  }, [visibleCustomers]);

  const getConversationSummary = (customerId) => {
    const items = conversations.filter((conv) => String(conv.customerId) === String(customerId));
    return {
      count: items.length,
      open: items.filter((conv) => conv.status !== 'CLOSED').length,
      lastAt: items
        .map((item) => item.lastMessageAt)
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a))[0] || null,
    };
  };

  const refreshSingleCustomer = async (customerId) => {
    try {
      const res = await customerApi.getById(customerId);
      const updatedCustomer = res.data;

      setSelectedCustomer(updatedCustomer);
      setCustomers((prev) =>
        prev.map((item) =>
          String(item.id) === String(updatedCustomer.id) ? { ...item, ...updatedCustomer } : item
        )
      );
    } catch {
      await load();
    }
  };

  return (
    <>
      {toast && (
        <div className={`toast toast-${toast.type || 'success'}`}>
          {toast.message}
        </div>
      )}

      <CustomerFormModal
        open={showForm}
        editingCustomer={editingCustomer}
        onClose={() => {
          setShowForm(false);
          setEditingCustomer(null);
        }}
        onSaved={() => {
          load();
          setToast({
            type: 'success',
            message: editingCustomer ? 'Đã cập nhật khách hàng.' : 'Đã tạo khách hàng mới.',
          });
        }}
      />

      <CustomerDetailModal
        open={!!selectedCustomer}
        customer={selectedCustomer}
        conversationSummary={
          selectedCustomer
            ? getConversationSummary(selectedCustomer.id)
            : { count: 0, open: 0, lastAt: null }
        }
        onClose={() => setSelectedCustomer(null)}
        onEdit={() => {
          setEditingCustomer(selectedCustomer);
          setShowForm(true);
          setSelectedCustomer(null);
        }}
        onDeleted={() => {
          load();
          setToast({ type: 'success', message: 'Khách hàng đã được xoá mềm.' });
        }}
        onOpenSend={() => {
          setShowSendModal(true);
        }}
        onRefreshCustomer={refreshSingleCustomer}
      />

      <SendMessageModal
        open={showSendModal}
        customer={selectedCustomer}
        onClose={() => setShowSendModal(false)}
        onSent={() => {
          setToast({ type: 'success', message: 'Đã gửi tin nhắn tới khách hàng.' });
        }}
      />

      <div className="topbar">
        <h1>Khách hàng</h1>
        <div className="topbar-actions">
          <button className="btn btn-secondary btn-sm" onClick={load}>Làm mới</button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditingCustomer(null);
              setShowForm(true);
            }}
          >
            ➕ Tạo khách hàng
          </button>
        </div>
      </div>

      <div className="page-content">
        <section className="hero-panel">
          <div className="hero-grid">
            <div>
              <span className="hero-kicker">Customer workspace</span>
              <h2 className="hero-title">Hồ sơ khách hàng gọn, rõ, thiên về hành động.</h2>
              <p className="hero-description">
                Màn này không đi theo kiểu CRM cũ với quá nhiều cột khó nhìn. Trọng tâm là đọc nhanh hồ sơ,
                xem kênh liên kết, biết mức độ hoạt động và thao tác ngay khi cần chăm sóc lại.
              </p>

              <div className="hero-actions">
                <div className="search-bar" style={{ minWidth: 320 }}>
                  <span>🔎</span>
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Tìm theo tên, email, điện thoại…"
                  />
                </div>

                <select
                  className="filter-select"
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                >
                  <option value="">Tất cả nguồn</option>
                  <option value="WEBCHAT">Webchat</option>
                  <option value="FACEBOOK">Facebook</option>
                  <option value="ZALO">Zalo</option>
                  <option value="EMAIL">Email</option>
                  <option value="SMS">SMS</option>
                </select>
              </div>
            </div>

            <div className="mini-stat-grid">
              <div className="mini-stat-card">
                <strong>{summary.total}</strong>
                <span>khách hàng đang hiển thị</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.active}</strong>
                <span>đã có kênh liên kết</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.emailKnown}</strong>
                <span>đã có email</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.topSource}</strong>
                <span>nguồn nổi bật</span>
              </div>
            </div>
          </div>
        </section>

        <div className="conversation-workspace">
          <div className="workspace-main">
            <div className="card">
              <div className="card-header">
                <h3>Danh sách khách hàng</h3>
                <div className="queue-toolbar">
                  <span className="badge badge-open">{visibleCustomers.length} hồ sơ</span>
                </div>
              </div>

              <div className="card-body">
                {loading ? (
                  <div className="spinner" />
                ) : visibleCustomers.length === 0 ? (
                  <div className="empty-state">
                    <p>Không có khách hàng phù hợp với bộ lọc hiện tại.</p>
                  </div>
                ) : (
                  <div className="queue-list">
                    {visibleCustomers.map((customer) => {
                      const conv = getConversationSummary(customer.id);

                      return (
                        <div
                          key={customer.id}
                          className="conversation-queue-item"
                          onClick={() => setSelectedCustomer(customer)}
                        >
                          <div className="queue-item-top">
                            <div>
                              <div className="queue-item-name">{customer.fullName || 'Khách chưa đặt tên'}</div>
                              <div className="queue-item-meta">
                                {customer.email || customer.phone || `ID #${shortId(customer.id)}`}
                              </div>
                            </div>

                            <span className={`badge badge-${(customer.source || 'webchat').toLowerCase()}`}>
                              {CHANNEL_META[customer.source]?.icon || '👤'} {customer.source || 'UNKNOWN'}
                            </span>
                          </div>

                          <div className="queue-item-preview">
                            {(customer.channels || []).length > 0
                              ? `Đã liên kết ${(customer.channels || []).length} kênh · Cập nhật ${formatDateTime(customer.updatedAt)}`
                              : 'Chưa có kênh liên kết'}
                          </div>

                          <div className="queue-item-footer">
                            <div className="queue-item-stats">
                              <span className="subtle-text">{conv.count} hội thoại</span>
                              <span className="subtle-text">{conv.open} đang mở</span>
                              <span className="subtle-text">Tạo lúc {formatDateTime(customer.createdAt)}</span>
                            </div>

                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                className="btn btn-secondary btn-sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingCustomer(customer);
                                  setShowForm(true);
                                }}
                              >
                                Sửa
                              </button>

                              <button
                                className="btn btn-primary btn-sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedCustomer(customer);
                                  setShowSendModal(true);
                                }}
                              >
                                Nhắn tin
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {totalPages > 1 && (
                  <div className="pagination">
                    <button disabled={page === 0} onClick={() => setPage((prev) => prev - 1)}>‹</button>
                    <span className="subtle-text">Trang {page + 1} / {totalPages}</span>
                    <button disabled={page >= totalPages - 1} onClick={() => setPage((prev) => prev + 1)}>›</button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <aside className="workspace-sidebar">
            <div className="panel-card">
              <div className="panel-title">Điểm nhấn UX</div>
              <ul className="panel-list">
                <li>Ưu tiên đọc nhanh hồ sơ, kênh liên kết và trạng thái hoạt động thay vì bảng quá nhiều cột.</li>
                <li>Các thao tác quan trọng như sửa, nhắn tin, xem chi tiết đều ở đúng vị trí gần ngữ cảnh.</li>
                <li>Phù hợp cho cả agent chăm sóc lẫn supervisor cần rà soát nhanh tệp khách hàng.</li>
              </ul>
            </div>

            <div className="panel-card">
              <div className="panel-title">Kênh đang hỗ trợ</div>
              <div className="channel-chip-list">
                {Object.entries(CHANNEL_META).map(([key, meta]) => (
                  <span key={key} className="channel-chip">
                    {meta.icon} {meta.label}
                  </span>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}