import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { conversationApi, customerApi, reportApi, ticketApi } from '../services/api';

const CHANNEL_META = {
  WEBCHAT: { icon: '🌐', label: 'Webchat', color: '#0ea5e9' },
  FACEBOOK: { icon: '📘', label: 'Facebook', color: '#2563eb' },
  ZALO: { icon: '💬', label: 'Zalo', color: '#0068ff' },
  EMAIL: { icon: '📧', label: 'Email', color: '#f59e0b' },
  SMS: { icon: '📱', label: 'SMS', color: '#10b981' },
};

const TICKET_STATUS_COLORS = {
  OPEN: '#ef4444',
  IN_PROGRESS: '#f59e0b',
  RESOLVED: '#10b981',
  CLOSED: '#64748b',
};

function formatDate(value) {
  if (!value) return '';
  try {
    const date = new Date(value);
    return `${date.getDate()}/${date.getMonth() + 1}`;
  } catch {
    return value;
  }
}

function niceNumber(value) {
  if (value == null) return '0';
  return new Intl.NumberFormat('vi-VN').format(value);
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: '#0f172a',
        color: '#fff',
        borderRadius: 14,
        padding: '12px 14px',
        boxShadow: '0 14px 34px rgba(15,23,42,.26)',
        minWidth: 160,
      }}
    >
      <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 8 }}>{label}</div>
      {payload.map((item) => (
        <div
          key={item.dataKey}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 13,
            marginTop: 4,
          }}
        >
          <span style={{ color: item.color }}>{item.name}</span>
          <strong>{niceNumber(item.value)}</strong>
        </div>
      ))}
    </div>
  );
}

function EmptyChart({ title = 'Chưa có dữ liệu để hiển thị.' }) {
  return (
    <div className="empty-state" style={{ padding: '48px 20px' }}>
      <p>{title}</p>
    </div>
  );
}

function MetricPanel({ title, rows }) {
  return (
    <div className="panel-card">
      <div className="panel-title">{title}</div>
      <div className="metric-list">
        {rows.map((row) => (
          <div key={row.label} className="metric-row">
            <span className="metric-row-label">{row.label}</span>
            <span className="metric-row-value" style={row.color ? { color: row.color } : undefined}>
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const [dashboard, setDashboard] = useState({});
  const [ticketStats, setTicketStats] = useState({});
  const [daily, setDaily] = useState([]);
  const [channels, setChannels] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const load = useCallback(async (soft = false) => {
    if (soft) setRefreshing(true);
    else setLoading(true);

    try {
      const [dashboardRes, ticketStatsRes, dailyRes, channelsRes, conversationRes, customerRes] =
        await Promise.allSettled([
          reportApi.getDashboard(),
          ticketApi.getStats(),
          reportApi.getDaily(),
          reportApi.getChannels(),
          conversationApi.getAll({ page: 0, size: 300 }),
          customerApi.getAll({ page: 0, size: 300 }),
        ]);

      if (dashboardRes.status === 'fulfilled') setDashboard(dashboardRes.value.data || {});
      if (ticketStatsRes.status === 'fulfilled') setTicketStats(ticketStatsRes.value.data || {});
      if (dailyRes.status === 'fulfilled') setDaily((dailyRes.value.data || []).slice().reverse());
      if (channelsRes.status === 'fulfilled') setChannels(channelsRes.value.data || []);
      if (conversationRes.status === 'fulfilled') setConversations(conversationRes.value.data?.content || []);
      if (customerRes.status === 'fulfilled') setCustomers(customerRes.value.data?.content || []);

      setLastUpdated(new Date());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const heroStats = useMemo(() => {
    const totalCustomers = dashboard.totalCustomers ?? customers.length;
    const totalConversations = dashboard.totalConversations ?? conversations.length;
    const totalTickets = ticketStats.TOTAL || 0;
    const resolved = (ticketStats.RESOLVED || 0) + (ticketStats.CLOSED || 0);
    const resolutionRate = totalTickets > 0 ? Math.round((resolved / totalTickets) * 100) : 0;

    return {
      totalCustomers,
      totalConversations,
      totalTickets,
      resolutionRate,
      resolved,
    };
  }, [dashboard, customers.length, conversations.length, ticketStats]);

  const dailyChartData = useMemo(() => {
    if (daily.length > 0) {
      return daily.map((item) => ({
        date: formatDate(item.reportDate),
        'Khách hàng': item.totalCustomers || 0,
        'Hội thoại': item.totalConversations || 0,
        'Bot xử lý': item.botHandledConversations || 0,
        'Agent xử lý': item.agentHandledConversations || 0,
      }));
    }

    const grouped = conversations.reduce((acc, conversation) => {
      const key = formatDate(conversation.lastMessageAt || conversation.createdAt || new Date());
      if (!acc[key]) {
        acc[key] = {
          date: key,
          'Khách hàng': 0,
          'Hội thoại': 0,
          'Bot xử lý': 0,
          'Agent xử lý': 0,
        };
      }
      acc[key]['Hội thoại'] += 1;
      if (conversation.status === 'BOT_HANDLING') acc[key]['Bot xử lý'] += 1;
      if (conversation.status === 'AGENT_HANDLING') acc[key]['Agent xử lý'] += 1;
      return acc;
    }, {});

    return Object.values(grouped).slice(-14);
  }, [daily, conversations]);

  const channelChartData = useMemo(() => {
    const summary = {};

    channels.forEach((item) => {
      if (!summary[item.channelType]) {
        summary[item.channelType] = {
          name: item.channelType,
          value: 0,
          messages: 0,
        };
      }
      summary[item.channelType].value += item.conversationCount || 0;
      summary[item.channelType].messages += item.messageCount || 0;
    });

    if (Object.keys(summary).length === 0) {
      conversations.forEach((conversation) => {
        if (!summary[conversation.channelType]) {
          summary[conversation.channelType] = {
            name: conversation.channelType,
            value: 0,
            messages: 0,
          };
        }
        summary[conversation.channelType].value += 1;
        summary[conversation.channelType].messages += conversation.messageCount || 0;
      });
    }

    return Object.values(summary);
  }, [channels, conversations]);

  const ticketPieData = useMemo(() => {
    return [
      { name: 'Mở', value: ticketStats.OPEN || 0, color: TICKET_STATUS_COLORS.OPEN },
      { name: 'Đang xử lý', value: ticketStats.IN_PROGRESS || 0, color: TICKET_STATUS_COLORS.IN_PROGRESS },
      { name: 'Đã giải quyết', value: ticketStats.RESOLVED || 0, color: TICKET_STATUS_COLORS.RESOLVED },
      { name: 'Đóng', value: ticketStats.CLOSED || 0, color: TICKET_STATUS_COLORS.CLOSED },
    ].filter((item) => item.value > 0);
  }, [ticketStats]);

  const conversationStatusData = useMemo(() => {
    const summary = conversations.reduce((acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(summary).map(([status, count]) => ({
      status,
      count,
    }));
  }, [conversations]);

  const channelMetricRows = useMemo(() => {
    return channelChartData
      .map((item) => {
        const meta = CHANNEL_META[item.name] || {
          icon: '💬',
          label: item.name,
          color: '#64748b',
        };
        return {
          label: `${meta.icon} ${meta.label}`,
          value: `${niceNumber(item.value)} hội thoại`,
          color: meta.color,
        };
      })
      .slice(0, 5);
  }, [channelChartData]);

  const operationalRows = useMemo(() => {
    const openConversations = conversations.filter((item) => item.status === 'OPEN').length;
    const agentHandling = conversations.filter((item) => item.status === 'AGENT_HANDLING').length;
    const botHandling = conversations.filter((item) => item.status === 'BOT_HANDLING').length;
    const customersWithEmail = customers.filter((item) => !!item.email).length;

    return [
      { label: 'Hội thoại đang mở', value: niceNumber(openConversations), color: '#2563eb' },
      { label: 'Agent đang xử lý', value: niceNumber(agentHandling), color: '#7c3aed' },
      { label: 'Bot đang xử lý', value: niceNumber(botHandling), color: '#f59e0b' },
      { label: 'Khách hàng có email', value: niceNumber(customersWithEmail), color: '#10b981' },
    ];
  }, [conversations, customers]);

  return (
    <>
      <div className="topbar">
        <h1>Reports</h1>
        <div className="topbar-actions">
          <span className="badge badge-webchat">
            {lastUpdated ? `Cập nhật ${lastUpdated.toLocaleTimeString('vi-VN')}` : 'Đang đồng bộ'}
          </span>
          <button className="btn btn-secondary btn-sm" onClick={() => load(true)} disabled={refreshing}>
            {refreshing ? 'Đang tải…' : 'Làm mới'}
          </button>
        </div>
      </div>

      <div className="page-content">
        <section className="hero-panel">
          <div className="hero-grid">
            <div>
              <span className="hero-kicker">Insight & performance</span>
              <h2 className="hero-title">Báo cáo vẫn đẹp, nhưng quan trọng hơn là phải đọc và hành động nhanh.</h2>
              <p className="hero-description">
                Màn báo cáo này giữ trọng tâm vào những con số đội vận hành thực sự cần: tăng trưởng luồng hội thoại,
                tải theo kênh, tình hình ticket và mức độ phân bổ bot/agent. Không cố nhồi quá nhiều biểu đồ khó dùng.
              </p>

              <div className="hero-actions">
                <span className="badge badge-open">{niceNumber(heroStats.totalConversations)} hội thoại</span>
                <span className="badge badge-open-ticket">{niceNumber(heroStats.totalTickets)} ticket</span>
                <span className="badge badge-resolved">{heroStats.resolutionRate}% giải quyết</span>
              </div>
            </div>

            <div className="mini-stat-grid">
              <div className="mini-stat-card">
                <strong>{niceNumber(heroStats.totalCustomers)}</strong>
                <span>tổng khách hàng</span>
              </div>
              <div className="mini-stat-card">
                <strong>{niceNumber(heroStats.totalConversations)}</strong>
                <span>tổng hội thoại</span>
              </div>
              <div className="mini-stat-card">
                <strong>{niceNumber(heroStats.totalTickets)}</strong>
                <span>tổng ticket</span>
              </div>
              <div className="mini-stat-card">
                <strong>{heroStats.resolutionRate}%</strong>
                <span>tỉ lệ giải quyết</span>
              </div>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="spinner" />
        ) : (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#2563eb20' }}>👥</div>
                <div>
                  <div className="stat-value">{niceNumber(heroStats.totalCustomers)}</div>
                  <div className="stat-label">Tổng khách hàng</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#7c3aed20' }}>💬</div>
                <div>
                  <div className="stat-value">{niceNumber(heroStats.totalConversations)}</div>
                  <div className="stat-label">Tổng hội thoại</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#ef444420' }}>🎫</div>
                <div>
                  <div className="stat-value">{niceNumber(heroStats.totalTickets)}</div>
                  <div className="stat-label">Tổng ticket</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon" style={{ background: '#10b98120' }}>✅</div>
                <div>
                  <div className="stat-value">{heroStats.resolutionRate}%</div>
                  <div className="stat-label">Tỉ lệ giải quyết</div>
                </div>
              </div>
            </div>

            <div className="page-grid-two" style={{ marginBottom: 20 }}>
              <div className="card">
                <div className="card-header">
                  <h3>📈 Diễn biến theo ngày</h3>
                </div>
                <div className="card-body">
                  {dailyChartData.length === 0 ? (
                    <EmptyChart />
                  ) : (
                    <ResponsiveContainer width="100%" height={280}>
                      <AreaChart data={dailyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="areaConversations" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                            <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="areaCustomers" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.18} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                        </defs>

                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                        <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                        <Tooltip content={<CustomTooltip />} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Area type="monotone" dataKey="Hội thoại" stroke="#2563eb" fill="url(#areaConversations)" strokeWidth={2} />
                        <Area type="monotone" dataKey="Khách hàng" stroke="#10b981" fill="url(#areaCustomers)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3>🎫 Tỉ trọng ticket</h3>
                </div>
                <div className="card-body">
                  {ticketPieData.length === 0 ? (
                    <EmptyChart />
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height={260}>
                        <PieChart>
                          <Pie
                            data={ticketPieData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={62}
                            outerRadius={92}
                            paddingAngle={4}
                          >
                            {ticketPieData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>

                      <div className="metric-list">
                        {ticketPieData.map((item) => (
                          <div key={item.name} className="metric-row">
                            <span className="metric-row-label">{item.name}</span>
                            <span className="metric-row-value" style={{ color: item.color }}>
                              {niceNumber(item.value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="page-grid-two" style={{ marginBottom: 20 }}>
              <div className="card">
                <div className="card-header">
                  <h3>📡 Phân bổ theo kênh</h3>
                </div>
                <div className="card-body">
                  {channelChartData.length === 0 ? (
                    <EmptyChart />
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                          <Pie
                            data={channelChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={96}
                            paddingAngle={3}
                          >
                            {channelChartData.map((item) => {
                              const meta = CHANNEL_META[item.name] || { color: '#64748b' };
                              return <Cell key={item.name} fill={meta.color} />;
                            })}
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>

                      <div className="metric-list">
                        {channelChartData.map((item) => {
                          const meta = CHANNEL_META[item.name] || {
                            icon: '💬',
                            label: item.name,
                            color: '#64748b',
                          };
                          return (
                            <div key={item.name} className="metric-row">
                              <span className="metric-row-label">{meta.icon} {meta.label}</span>
                              <span className="metric-row-value" style={{ color: meta.color }}>
                                {niceNumber(item.value)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3>🤖 So sánh trạng thái hội thoại</h3>
                </div>
                <div className="card-body">
                  {conversationStatusData.length === 0 ? (
                    <EmptyChart />
                  ) : (
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={conversationStatusData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#64748b' }} />
                        <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar dataKey="count" name="Số lượng" radius={[12, 12, 0, 0]}>
                          {conversationStatusData.map((item) => {
                            const color =
                              item.status === 'BOT_HANDLING'
                                ? '#f59e0b'
                                : item.status === 'AGENT_HANDLING'
                                  ? '#7c3aed'
                                  : item.status === 'OPEN'
                                    ? '#2563eb'
                                    : '#64748b';
                            return <Cell key={item.status} fill={color} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            <div className="page-grid-two">
              <MetricPanel title="Operational highlights" rows={operationalRows} />
              <MetricPanel title="Top channel metrics" rows={channelMetricRows} />
            </div>
          </>
        )}
      </div>
    </>
  );
}