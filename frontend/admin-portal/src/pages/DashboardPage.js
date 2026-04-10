import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { conversationApi, reportApi, ticketApi } from '../services/api';

function StatCard({ icon, label, value, color }) {
  return (
    <div className="stat-card">
      <div className="stat-icon" style={{ background: `${color}20` }}>{icon}</div>
      <div>
        <div className="stat-value">{value ?? '—'}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    OPEN: 'badge-open',
    CLOSED: 'badge-closed',
    BOT_HANDLING: 'badge-bot_handling',
    AGENT_HANDLING: 'badge-agent_handling',
  };

  const labels = {
    OPEN: 'Mở',
    CLOSED: 'Đóng',
    BOT_HANDLING: 'Bot',
    AGENT_HANDLING: 'Agent',
  };

  return <span className={`badge ${map[status] || 'badge-open'}`}>{labels[status] || status}</span>;
}

const channelLabel = {
  WEBCHAT: '🌐 Webchat',
  FACEBOOK: '📘 Facebook',
  ZALO: '💬 Zalo',
  EMAIL: '📧 Email',
  SMS: '📱 SMS',
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({});
  const [ticketStats, setTicketStats] = useState({});
  const [recentConvs, setRecentConvs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [dashboard, tStats, convs] = await Promise.allSettled([
          reportApi.getDashboard(),
          ticketApi.getStats(),
          conversationApi.getAll({ page: 0, size: 6 }),
        ]);

        if (dashboard.status === 'fulfilled') setStats(dashboard.value.data || {});
        if (tStats.status === 'fulfilled') setTicketStats(tStats.value.data || {});
        if (convs.status === 'fulfilled') setRecentConvs(convs.value.data.content || []);

        try {
          const botHandlingRes = await conversationApi.getAll({ page: 0, size: 1, status: 'BOT_HANDLING' });
          setStats((prev) => ({
            ...prev,
            botHandling: botHandlingRes.data?.totalElements || 0,
          }));
        } catch {
          // ignore partial metric failure
        }
      } finally {
        setLoading(false);
      }
    };

    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  const dashboardHighlights = useMemo(
    () => [
      {
        value: stats.totalConversations ?? 0,
        label: 'Hội thoại đang được hệ thống theo dõi',
      },
      {
        value: ticketStats.OPEN ?? 0,
        label: 'Ticket mở cần chú ý',
      },
      {
        value: stats.botHandling ?? 0,
        label: 'Luồng đang ở trạng thái bot xử lý',
      },
      {
        value: (ticketStats.RESOLVED || 0) + (ticketStats.CLOSED || 0),
        label: 'Case đã hoàn tất',
      },
    ],
    [stats, ticketStats]
  );

  return (
    <>
      <div className="topbar">
        <h1>Operations center</h1>
        <div className="topbar-actions">
          <span className="badge badge-webchat">Live refresh 30s</span>
          <Link to="/reports" className="btn btn-secondary btn-sm">Xem báo cáo</Link>
        </div>
      </div>

      <div className="page-content">
        <section className="hero-panel">
          <div className="hero-grid">
            <div>
              <span className="hero-kicker">Omnichannel performance</span>
              <h2 className="hero-title">Một dashboard thiên về vận hành hơn là chỉ “quản trị”.</h2>
              <p className="hero-description">
                Toàn bộ cách trình bày được làm lại theo hướng dễ đọc nhanh cho nhân viên tư vấn, supervisor và admin:
                bớt nặng bảng biểu khô, tăng visual hierarchy và giữ trọng tâm vào queue, trạng thái xử lý và tốc độ phản hồi.
              </p>

              <div className="hero-actions">
                <Link to="/conversations" className="btn btn-primary">Mở inbox hội thoại</Link>
                <Link to="/tickets" className="btn btn-secondary">Đi tới ticket</Link>
              </div>
            </div>

            <div className="mini-stat-grid">
              {dashboardHighlights.map((item) => (
                <div key={item.label} className="mini-stat-card">
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {loading ? (
          <div className="spinner" />
        ) : (
          <>
            <div className="stats-grid">
              <StatCard icon="👥" label="Tổng khách hàng" value={stats.totalCustomers} color="#2563eb" />
              <StatCard icon="💬" label="Tổng hội thoại" value={stats.totalConversations} color="#7c3aed" />
              <StatCard icon="🎫" label="Ticket mở" value={ticketStats.OPEN} color="#ef4444" />
              <StatCard icon="✅" label="Ticket đã đóng" value={(ticketStats.RESOLVED || 0) + (ticketStats.CLOSED || 0)} color="#10b981" />
              <StatCard icon="🤖" label="Bot đang xử lý" value={stats.botHandling ?? 0} color="#f59e0b" />
              <StatCard icon="📋" label="Tổng ticket" value={ticketStats.TOTAL} color="#0ea5e9" />
            </div>

            <div className="page-grid-two">
              <div className="card">
                <div className="card-header">
                  <h3>💬 Hội thoại gần đây</h3>
                  <Link to="/conversations" className="btn btn-secondary btn-sm">Xem tất cả</Link>
                </div>

                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Kênh</th>
                        <th>Trạng thái</th>
                        <th>Thời gian cập nhật</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentConvs.length === 0 && (
                        <tr>
                          <td colSpan={3} style={{ textAlign: 'center', color: '#94a3b8', padding: 24 }}>
                            Chưa có hội thoại
                          </td>
                        </tr>
                      )}

                      {recentConvs.map((c) => (
                        <tr key={c.id} onClick={() => navigate(`/conversations/${c.id}`)}>
                          <td>
                            <span className={`badge badge-${c.channelType?.toLowerCase()}`}>
                              {channelLabel[c.channelType] || c.channelType}
                            </span>
                          </td>
                          <td><StatusBadge status={c.status} /></td>
                          <td style={{ fontSize: 12, color: '#94a3b8' }}>
                            {c.lastMessageAt ? new Date(c.lastMessageAt).toLocaleString('vi-VN') : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3>🎫 Thống kê Ticket</h3>
                  <Link to="/tickets" className="btn btn-secondary btn-sm">Quản lý ticket</Link>
                </div>

                <div className="card-body">
                  <div className="metric-list">
                    {[
                      { label: 'Đang mở', key: 'OPEN', color: '#ef4444' },
                      { label: 'Đang xử lý', key: 'IN_PROGRESS', color: '#f59e0b' },
                      { label: 'Đã giải quyết', key: 'RESOLVED', color: '#10b981' },
                      { label: 'Đã đóng', key: 'CLOSED', color: '#64748b' },
                    ].map((item) => (
                      <div className="metric-row" key={item.key}>
                        <span className="metric-row-label">{item.label}</span>
                        <span className="metric-row-value" style={{ color: item.color }}>
                          {ticketStats[item.key] ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}