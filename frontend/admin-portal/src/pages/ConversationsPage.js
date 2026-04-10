import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, conversationApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const STATUS_OPTIONS = ['', 'OPEN', 'BOT_HANDLING', 'AGENT_HANDLING', 'CLOSED'];
const STATUS_LABELS = {
  '': 'Tất cả',
  OPEN: 'Mở',
  BOT_HANDLING: 'Bot',
  AGENT_HANDLING: 'Agent',
  CLOSED: 'Đóng',
};

const CH_LABELS = {
  WEBCHAT: '🌐 Webchat',
  FACEBOOK: '📘 Facebook',
  ZALO: '💬 Zalo',
  EMAIL: '📧 Email',
  SMS: '📱 SMS',
};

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
    BOT_HANDLING: 'Bot đang xử lý',
    AGENT_HANDLING: 'Agent xử lý',
  };
  return <span className={`badge ${cls[status] || 'badge-open'}`}>{lbl[status] || status}</span>;
}

function shortId(value) {
  if (!value) return '—';
  return String(value).slice(0, 8);
}

function formatTime(value) {
  if (!value) return 'Chưa cập nhật';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return value;
  }
}

export default function ConversationsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAssign, setShowAssign] = useState(null);
  const [agents, setAgents] = useState([]);
  const [myOnly, setMyOnly] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await conversationApi.getAll({
        page,
        size: 20,
        status: statusFilter || undefined,
      });

      setConversations(res.data?.content || []);
      setTotalPages(res.data?.totalPages || 0);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    authApi.getUsers().then((r) => setAgents(r.data || [])).catch(() => {});
  }, []);

  const filteredConversations = useMemo(() => {
    return conversations.filter((item) => {
      const matchesMine = !myOnly || item.assignedUserId === user?.id;
      const haystack = [
        item.subject,
        item.customerName,
        item.customerId,
        item.channelType,
        item.status,
        item.id,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesQuery = !query.trim() || haystack.includes(query.trim().toLowerCase());
      return matchesMine && matchesQuery;
    });
  }, [conversations, myOnly, query, user?.id]);

  const summary = useMemo(() => {
    return {
      total: filteredConversations.length,
      bot: filteredConversations.filter((c) => c.status === 'BOT_HANDLING').length,
      agent: filteredConversations.filter((c) => c.status === 'AGENT_HANDLING').length,
      unassigned: filteredConversations.filter((c) => !c.assignedUserId).length,
    };
  }, [filteredConversations]);

  const assign = async (conversationId, agent) => {
    await conversationApi.assign(conversationId, {
      userId: agent.id,
      userName: agent.fullName,
    });
    setShowAssign(null);
    load();
  };

  return (
    <>
      <div className="topbar">
        <h1>Inbox hội thoại</h1>
        <div className="topbar-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => setMyOnly((prev) => !prev)}>
            {myOnly ? 'Hiện tất cả' : 'Chỉ của tôi'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={load}>
            🔄 Làm mới
          </button>
        </div>
      </div>

      <div className="page-content">
        <section className="hero-panel">
          <div className="hero-grid">
            <div>
              <span className="hero-kicker">Conversation-first workspace</span>
              <h2 className="hero-title">Thiết kế inbox theo hướng tư vấn viên dùng thật mỗi ngày.</h2>
              <p className="hero-description">
                Thay vì cảm giác một bảng admin nặng nề, màn này được tổ chức như một queue làm việc:
                lọc nhanh, nhìn nhanh, biết ai đang xử lý, bot đang giữ bao nhiêu luồng và chỗ nào cần nhận ngay.
              </p>

              <div className="hero-actions">
                <div className="search-bar queue-search" style={{ marginBottom: 0, minWidth: 320 }}>
                  <span>🔎</span>
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm theo khách hàng, kênh, chủ đề, mã hội thoại…"
                  />
                </div>
              </div>
            </div>

            <div className="mini-stat-grid">
              <div className="mini-stat-card">
                <strong>{summary.total}</strong>
                <span>Hội thoại đang hiển thị trong queue</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.agent}</strong>
                <span>Đang ở agent handling</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.bot}</strong>
                <span>Bot đang xử lý</span>
              </div>
              <div className="mini-stat-card">
                <strong>{summary.unassigned}</strong>
                <span>Chưa được phân công</span>
              </div>
            </div>
          </div>
        </section>

        <div className="conversation-workspace">
          <div className="workspace-main">
            <div className="card">
              <div className="card-header">
                <h3>Queue hội thoại</h3>
                <div className="queue-toolbar">
                  {STATUS_OPTIONS.map((status) => (
                    <button
                      key={status}
                      className={`btn btn-sm ${statusFilter === status ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => {
                        setStatusFilter(status);
                        setPage(0);
                      }}
                    >
                      {STATUS_LABELS[status]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card-body">
                {loading ? (
                  <div className="spinner" />
                ) : filteredConversations.length === 0 ? (
                  <div className="empty-state">
                    <p>Không có hội thoại nào phù hợp với bộ lọc hiện tại.</p>
                  </div>
                ) : (
                  <div className="queue-list">
                    {filteredConversations.map((item) => (
                      <div
                        key={item.id}
                        className="conversation-queue-item"
                        onClick={() => navigate(`/conversations/${item.id}`)}
                      >
                        <div className="queue-item-top">
                          <div>
                            <div className="queue-item-name">
                              {item.customerName || `Khách #${shortId(item.customerId || item.id)}`}
                            </div>
                            <div className="queue-item-meta">
                              {item.subject || 'Chưa có tiêu đề hội thoại'}
                            </div>
                          </div>

                          <span className={`badge badge-${item.channelType?.toLowerCase()}`}>
                            {CH_LABELS[item.channelType] || item.channelType}
                          </span>
                        </div>

                        <div className="queue-item-preview">
                          Mã hội thoại #{shortId(item.id)} · Agent:{' '}
                          {item.assignedUserId ? shortId(item.assignedUserId) : 'Chưa phân công'}
                        </div>

                        <div className="queue-item-footer">
                          <div className="queue-item-stats">
                            <StatusBadge status={item.status} />
                            <span className="subtle-text">{item.messageCount ?? 0} tin nhắn</span>
                            <span className="subtle-text">Cập nhật: {formatTime(item.lastMessageAt)}</span>
                          </div>

                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowAssign(item);
                            }}
                          >
                            Phân công
                          </button>
                        </div>
                      </div>
                    ))}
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
              <div className="panel-title">Tư duy màn hình này</div>
              <ul className="panel-list">
                <li>Ưu tiên tốc độ scan queue cho tư vấn viên thay vì bảng admin truyền thống.</li>
                <li>Mỗi card giữ đủ meta để quyết định nhanh: kênh, trạng thái, agent, thời điểm cập nhật.</li>
                <li>Filter và search nằm ngay đầu flow để thao tác ít hơn.</li>
              </ul>
            </div>

            <div className="panel-card">
              <div className="panel-title">Gợi ý xử lý nhanh</div>
              <div className="panel-stack">
                <div className="summary-pill">
                  <strong>{summary.unassigned}</strong>
                  <span>luồng chưa có người nhận</span>
                </div>
                <div className="summary-pill">
                  <strong>{summary.bot}</strong>
                  <span>luồng đang nằm ở bot</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {showAssign && (
        <div className="modal-overlay" onClick={() => setShowAssign(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Phân công hội thoại</h3>
              <button className="modal-close" onClick={() => setShowAssign(null)}>×</button>
            </div>

            <div className="modal-body">
              <div className="alert alert-info">
                Hội thoại #{shortId(showAssign.id)} · {showAssign.customerName || 'Khách hàng ẩn danh'}
              </div>

              {agents.filter((a) => a.role !== 'ADMIN').map((agent) => (
                <div
                  key={agent.id}
                  className="info-row"
                  style={{ marginBottom: 10, alignItems: 'center' }}
                >
                  <div>
                    <strong style={{ display: 'block', textAlign: 'left' }}>{agent.fullName}</strong>
                    <span>{agent.role}</span>
                  </div>

                  <button className="btn btn-primary btn-sm" onClick={() => assign(showAssign.id, agent)}>
                    Phân công
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}