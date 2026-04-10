import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi, customerApi, ticketApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const PRIORITY_BADGES = {
  LOW: 'badge-low',
  MEDIUM: 'badge-medium',
  HIGH: 'badge-high',
  URGENT: 'badge-urgent',
};

const STATUS_BADGES = {
  OPEN: 'badge-open-ticket',
  IN_PROGRESS: 'badge-in_progress',
  RESOLVED: 'badge-resolved',
  CLOSED: 'badge-closed',
};

const STATUS_LABELS = {
  OPEN: 'Mở',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã giải quyết',
  CLOSED: 'Đóng',
};

const FLOW = {
  OPEN: { next: 'IN_PROGRESS', label: 'Bắt đầu xử lý' },
  IN_PROGRESS: { next: 'RESOLVED', label: 'Đánh dấu đã giải quyết' },
  RESOLVED: { next: 'CLOSED', label: 'Đóng ticket' },
  CLOSED: { next: null, label: null },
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

function TicketFormModal({ open, onClose, onSaved, customers, agents, currentUser }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM',
    customerId: '',
    assignedUserId: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      title: '',
      description: '',
      priority: 'MEDIUM',
      customerId: customers?.[0]?.id || '',
      assignedUserId: '',
    });
  }, [open, customers]);

  if (!open) return null;

  const save = async () => {
    if (!form.title.trim() || !form.customerId) return;
    setSaving(true);
    try {
      await ticketApi.create({
        title: form.title.trim(),
        description: form.description.trim() || null,
        priority: form.priority,
        customerId: form.customerId,
        assignedUserId: form.assignedUserId || null,
        createdBy: currentUser?.id || null,
      });
      onSaved?.();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🎫 Tạo ticket mới</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Tiêu đề *</label>
            <input
              className="form-control"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Ví dụ: Cần xác minh đơn hàng"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Mô tả</label>
            <textarea
              className="form-control"
              rows={4}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Mô tả ngắn gọn vấn đề cần xử lý…"
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Khách hàng *</label>
              <select
                className="form-control"
                value={form.customerId}
                onChange={(e) => setForm((prev) => ({ ...prev, customerId: e.target.value }))}
              >
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.fullName} {customer.email ? `— ${customer.email}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Ưu tiên</label>
              <select
                className="form-control"
                value={form.priority}
                onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
              >
                <option value="LOW">🟢 Thấp</option>
                <option value="MEDIUM">🟡 Trung bình</option>
                <option value="HIGH">🟠 Cao</option>
                <option value="URGENT">🔴 Khẩn cấp</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Phân công ban đầu</label>
            <select
              className="form-control"
              value={form.assignedUserId}
              onChange={(e) => setForm((prev) => ({ ...prev, assignedUserId: e.target.value }))}
            >
              <option value="">Chưa phân công</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.fullName} ({agent.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button
            className="btn btn-primary"
            onClick={save}
            disabled={saving || !form.title.trim() || !form.customerId}
          >
            {saving ? 'Đang tạo…' : 'Tạo ticket'}
          </button>
        </div>
      </div>
    </div>
  );
}

function TicketDetailModal({ open, ticket, customers, agents, onClose, onSaved, onToast }) {
  const { user } = useAuth();

  const [localTicket, setLocalTicket] = useState(ticket);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  useEffect(() => {
    setLocalTicket(ticket);
  }, [ticket]);

  useEffect(() => {
    if (!open || !ticket?.id) return;
    setLoadingComments(true);
    ticketApi.getComments(ticket.id)
      .then((res) => setComments(res.data || []))
      .finally(() => setLoadingComments(false));
  }, [open, ticket?.id]);

  if (!open || !localTicket) return null;

  const customer = customers.find((item) => String(item.id) === String(localTicket.customerId));
  const assignedAgent = agents.find((item) => String(item.id) === String(localTicket.assignedUserId));
  const flow = FLOW[localTicket.status] || FLOW.OPEN;

  const updateTicket = async (payload) => {
    const res = await ticketApi.update(localTicket.id, payload);
    const updated = res.data;
    setLocalTicket(updated);
    onSaved?.(updated);
  };

  const addComment = async () => {
    if (!commentText.trim()) return;
    await ticketApi.addComment(localTicket.id, {
      userId: user?.id,
      content: commentText.trim(),
    });
    const res = await ticketApi.getComments(localTicket.id);
    setComments(res.data || []);
    setCommentText('');
    onToast?.({ type: 'success', message: 'Đã thêm bình luận.' });
  };

  const goNext = async () => {
    if (!flow.next) return;
    await updateTicket({ status: flow.next });
    onToast?.({ type: 'success', message: `Ticket chuyển sang trạng thái ${STATUS_LABELS[flow.next]}.` });
  };

  const assignAgent = async (agentId) => {
    await updateTicket({ assignedUserId: agentId || null });
    onToast?.({ type: 'success', message: 'Đã cập nhật người phụ trách.' });
  };

  const changePriority = async (priority) => {
    await updateTicket({ priority });
    onToast?.({ type: 'success', message: 'Đã cập nhật mức độ ưu tiên.' });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>🎫 {localTicket.title}</h3>
            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <span className={`badge ${PRIORITY_BADGES[localTicket.priority] || 'badge-medium'}`}>
                {localTicket.priority}
              </span>
              <span className={`badge ${STATUS_BADGES[localTicket.status] || 'badge-open-ticket'}`}>
                {STATUS_LABELS[localTicket.status] || localTicket.status}
              </span>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <div className="page-grid-two">
            <div className="panel-card">
              <div className="panel-title">Thông tin ticket</div>
              <div className="info-list">
                <div className="info-row">
                  <span>Khách hàng</span>
                  <strong>{customer?.fullName || `#${shortId(localTicket.customerId)}`}</strong>
                </div>
                <div className="info-row">
                  <span>Agent phụ trách</span>
                  <strong>{assignedAgent?.fullName || 'Chưa phân công'}</strong>
                </div>
                <div className="info-row">
                  <span>Ngày tạo</span>
                  <strong>{formatDateTime(localTicket.createdAt)}</strong>
                </div>
                <div className="info-row">
                  <span>Cập nhật</span>
                  <strong>{formatDateTime(localTicket.updatedAt)}</strong>
                </div>
                <div className="info-row">
                  <span>Đóng lúc</span>
                  <strong>{formatDateTime(localTicket.closedAt)}</strong>
                </div>
              </div>
            </div>

            <div className="panel-card">
              <div className="panel-title">Hành động nhanh</div>
              <div className="quick-actions">
                {flow.next && (
                  <button className="btn btn-primary" onClick={goNext}>
                    {flow.label}
                  </button>
                )}

                <select
                  className="form-control"
                  value={localTicket.assignedUserId || ''}
                  onChange={(e) => assignAgent(e.target.value || null)}
                >
                  <option value="">Chưa phân công</option>
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.fullName} ({agent.role})
                    </option>
                  ))}
                </select>

                <select
                  className="form-control"
                  value={localTicket.priority}
                  onChange={(e) => changePriority(e.target.value)}
                >
                  <option value="LOW">🟢 LOW</option>
                  <option value="MEDIUM">🟡 MEDIUM</option>
                  <option value="HIGH">🟠 HIGH</option>
                  <option value="URGENT">🔴 URGENT</option>
                </select>
              </div>
            </div>
          </div>

          {localTicket.description && (
            <div className="panel-card" style={{ marginTop: 16 }}>
              <div className="panel-title">Mô tả</div>
              <div className="subtle-text" style={{ lineHeight: 1.75, fontSize: 14, color: '#334155' }}>
                {localTicket.description}
              </div>
            </div>
          )}

          <div className="panel-card" style={{ marginTop: 16 }}>
            <div className="panel-title">Bình luận nội bộ</div>

            <div className="panel-stack">
              <div className="chat-input-area" style={{ padding: 0, borderTop: 'none', background: 'transparent' }}>
                <textarea
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Thêm ghi chú hoặc cập nhật xử lý…"
                />
                <button className="btn btn-primary" onClick={addComment} disabled={!commentText.trim()}>
                  Gửi
                </button>
              </div>

              <div className="panel-stack">
                {loadingComments ? (
                  <div className="subtle-text">Đang tải bình luận…</div>
                ) : comments.length === 0 ? (
                  <div className="subtle-text">Chưa có bình luận nào.</div>
                ) : (
                  comments.map((comment) => (
                    <div key={comment.id} className="info-row" style={{ alignItems: 'flex-start' }}>
                      <div>
                        <span>#{shortId(comment.userId)}</span>
                        <div style={{ marginTop: 8, color: '#334155', lineHeight: 1.65, fontSize: 14 }}>
                          {comment.commentContent}
                        </div>
                      </div>
                      <strong style={{ fontSize: 12, color: '#94a3b8' }}>
                        {formatDateTime(comment.createdAt)}
                      </strong>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}

export default function TicketsPage() {
  const { user } = useAuth();

  const [tickets, setTickets] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [query, setQuery] = useState('');
  const [myOnly, setMyOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [showCreate, setShowCreate] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ticketRes, customerRes, userRes, statsRes] = await Promise.allSettled([
        ticketApi.getAll({
          page,
          size: 18,
          status: statusFilter || undefined,
        }),
        customerApi.getAll({ page: 0, size: 300 }),
        authApi.getUsers(),
        ticketApi.getStats(),
      ]);

      if (ticketRes.status === 'fulfilled') {
        setTickets(ticketRes.value.data?.content || []);
        setTotalPages(ticketRes.value.data?.totalPages || 0);
      }

      if (customerRes.status === 'fulfilled') {
        setCustomers(customerRes.value.data?.content || []);
      }

      if (userRes.status === 'fulfilled') {
        setAgents((userRes.value.data || []).filter((item) => item.role !== 'ADMIN'));
      }

      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value.data || {});
      }
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const visibleTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const matchesPriority = !priorityFilter || ticket.priority === priorityFilter;
      const matchesMine = !myOnly || String(ticket.assignedUserId) === String(user?.id);
      const haystack = [
        ticket.title,
        ticket.description,
        ticket.priority,
        ticket.status,
        ticket.id,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesQuery = !query.trim() || haystack.includes(query.trim().toLowerCase());
      return matchesPriority && matchesMine && matchesQuery;
    });
  }, [tickets, priorityFilter, myOnly, query, user?.id]);

  const customerMap = useMemo(() => {
    return customers.reduce((acc, customer) => {
      acc[String(customer.id)] = customer;
      return acc;
    }, {});
  }, [customers]);

  const summary = useMemo(() => {
    return {
      total: visibleTickets.length,
      open: visibleTickets.filter((t) => t.status === 'OPEN').length,
      processing: visibleTickets.filter((t) => t.status === 'IN_PROGRESS').length,
      urgent: visibleTickets.filter((t) => t.priority === 'URGENT').length,
    };
  }, [visibleTickets]);

  return (
    <>
      {toast && <div className={`toast toast-${toast.type || 'success'}`}>{toast.message}</div>}

      <TicketFormModal
        open={showCreate}
        customers={customers}
        agents={agents}
        currentUser={user}
        onClose={() => setShowCreate(false)}
        onSaved={() => {
          load();
          setToast({ type: 'success', message: 'Đã tạo ticket mới.' });
        }}
      />

      <TicketDetailModal
        open={!!selectedTicket}
        ticket={selectedTicket}
        customers={customers}
        agents={agents}
        onClose={() => setSelectedTicket(null)}
        onSaved={(updated) => {
          setTickets((prev) => prev.map((item) => (String(item.id) === String(updated.id) ? updated : item)));
          setSelectedTicket(updated);
          load();
        }}
        onToast={setToast}
      />

      <div className="topbar">
        <h1>Tickets</h1>
        <div className="topbar-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => setMyOnly((prev) => !prev)}>
            {myOnly ? 'Hiện tất cả' : 'Chỉ ticket của tôi'}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={load}>Làm mới</button>
          <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
            ➕ Tạo ticket
          </button>
        </div>
      </div>

      <div className="page-content">
        <section className="hero-panel">
          <div className="hero-grid">
            <div>
              <span className="hero-kicker">Support workflow</span>
              <h2 className="hero-title">Một workspace ticket rõ luồng và dễ theo dõi tiến độ.</h2>
              <p className="hero-description">
                Màn này ưu tiên giúp agent và supervisor nhìn nhanh mức độ khẩn cấp, trạng thái xử lý,
                người phụ trách và bước tiếp theo của từng ticket thay vì chỉ là một danh sách khô.
              </p>

              <div className="hero-actions">
                <div className="search-bar" style={{ minWidth: 320 }}>
                  <span>🔎</span>
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm theo tiêu đề, nội dung, mã ticket…"
                  />
                </div>

                <select
                  className="filter-select"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                >
                  <option value="">Tất cả ưu tiên</option>
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
            </div>

            <div className="mini-stat-grid">
              <div className="mini-stat-card">
                <strong>{summary.total}</strong>
                <span>ticket đang hiển thị</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.open}</strong>
                <span>trạng thái mở</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.processing}</strong>
                <span>đang xử lý</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.urgent}</strong>
                <span>mức khẩn cấp</span>
              </div>
            </div>
          </div>
        </section>

        <div className="conversation-workspace">
          <div className="workspace-main">
            <div className="card">
              <div className="card-header">
                <h3>Queue ticket</h3>
                <div className="queue-toolbar">
                  {['', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((status) => (
                    <button
                      key={status || 'ALL'}
                      className={`btn btn-sm ${statusFilter === status ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => {
                        setStatusFilter(status);
                        setPage(0);
                      }}
                    >
                      {status ? STATUS_LABELS[status] : 'Tất cả'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card-body">
                <div className="summary-strip">
                  <div className="summary-pill">
                    <strong>{stats.OPEN ?? 0}</strong>
                    <span>ticket mở</span>
                  </div>
                  <div className="summary-pill">
                    <strong>{stats.IN_PROGRESS ?? 0}</strong>
                    <span>đang xử lý</span>
                  </div>
                  <div className="summary-pill">
                    <strong>{stats.RESOLVED ?? 0}</strong>
                    <span>đã giải quyết</span>
                  </div>
                  <div className="summary-pill">
                    <strong>{stats.CLOSED ?? 0}</strong>
                    <span>đã đóng</span>
                  </div>
                </div>

                {loading ? (
                  <div className="spinner" />
                ) : visibleTickets.length === 0 ? (
                  <div className="empty-state">
                    <p>Không có ticket phù hợp với bộ lọc hiện tại.</p>
                  </div>
                ) : (
                  <div className="queue-list">
                    {visibleTickets.map((ticket) => {
                      const customer = customerMap[String(ticket.customerId)];

                      return (
                        <div
                          key={ticket.id}
                          className="conversation-queue-item"
                          onClick={() => setSelectedTicket(ticket)}
                        >
                          <div className="queue-item-top">
                            <div>
                              <div className="queue-item-name">{ticket.title}</div>
                              <div className="queue-item-meta">
                                {customer?.fullName || `Khách #${shortId(ticket.customerId)}`}
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <span className={`badge ${PRIORITY_BADGES[ticket.priority] || 'badge-medium'}`}>
                                {ticket.priority}
                              </span>
                              <span className={`badge ${STATUS_BADGES[ticket.status] || 'badge-open-ticket'}`}>
                                {STATUS_LABELS[ticket.status] || ticket.status}
                              </span>
                            </div>
                          </div>

                          <div className="queue-item-preview">
                            {ticket.description || 'Chưa có mô tả chi tiết cho ticket này.'}
                          </div>

                          <div className="queue-item-footer">
                            <div className="queue-item-stats">
                              <span className="subtle-text">Mã #{shortId(ticket.id)}</span>
                              <span className="subtle-text">Người phụ trách: {ticket.assignedUserId ? shortId(ticket.assignedUserId) : 'Chưa phân công'}</span>
                              <span className="subtle-text">Tạo lúc {formatDateTime(ticket.createdAt)}</span>
                            </div>

                            <button className="btn btn-secondary btn-sm">
                              Xem chi tiết
                            </button>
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
              <div className="panel-title">Luồng chuẩn</div>
              <ul className="panel-list">
                <li><strong>Mở</strong> → tiếp nhận yêu cầu ban đầu.</li>
                <li><strong>Đang xử lý</strong> → agent đang thao tác hoặc phối hợp nội bộ.</li>
                <li><strong>Đã giải quyết</strong> → vấn đề đã được xử lý xong.</li>
                <li><strong>Đóng</strong> → hoàn tất vòng đời ticket.</li>
              </ul>
            </div>

            <div className="panel-card">
              <div className="panel-title">Ưu tiên</div>
              <div className="panel-stack">
                {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((priority) => (
                  <div key={priority} className="info-row">
                    <span>{priority}</span>
                    <strong className={`badge ${PRIORITY_BADGES[priority]}`}>{priority}</strong>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}