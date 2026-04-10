import React, { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', hint: 'Tổng quan vận hành', icon: '📊', roles: ['ADMIN', 'MANAGER', 'AGENT'] },
  { to: '/conversations', label: 'Hội thoại', hint: 'Inbox đa kênh', icon: '💬', roles: ['ADMIN', 'MANAGER', 'AGENT'] },
  { to: '/customers', label: 'Khách hàng', hint: 'Hồ sơ & lịch sử', icon: '👥', roles: ['ADMIN', 'MANAGER', 'AGENT'] },
  { to: '/tickets', label: 'Ticket', hint: 'Xử lý escalation', icon: '🎫', roles: ['ADMIN', 'MANAGER', 'AGENT'] },
  { to: '/chatbot', label: 'Chatbot / FAQ', hint: 'Tự động hoá', icon: '🤖', roles: ['ADMIN', 'MANAGER'] },
  { to: '/reports', label: 'Báo cáo', hint: 'Hiệu suất & xu hướng', icon: '📈', roles: ['ADMIN', 'MANAGER'] },
  { to: '/simulator', label: 'Mô phỏng kênh', hint: 'Test luồng incoming', icon: '🔌', roles: ['ADMIN'] },
];

const NOTIF_ICONS = {
  ASSIGNED: '🎯',
  TICKET_CREATED: '🎫',
  NEW_MESSAGE: '💬',
  DEFAULT: '📢',
};

const ROLE_META = {
  ADMIN: { label: 'Admin', tone: 'admin', emoji: '🔴' },
  MANAGER: { label: 'Manager', tone: 'manager', emoji: '🟡' },
  AGENT: { label: 'Agent', tone: 'agent', emoji: '🟢' },
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const roleMeta = ROLE_META[user?.role] || ROLE_META.AGENT;

  const pushNotif = (notif) => {
    setNotifications((prev) => [
      {
        id: Date.now() + Math.random(),
        ...notif,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      },
      ...prev,
    ].slice(0, 30));

    if (Notification.permission === 'granted') {
      new Notification(`OmniCRM — ${notif.title || 'Thông báo mới'}`, {
        body: notif.message,
        icon: '/favicon.ico',
      });
    }
  };

  useEffect(() => {
    if (!user?.id) return undefined;

    const token = localStorage.getItem('token');
    const client = new Client({
      webSocketFactory: () => new SockJS('/ws'),
      connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe(`/topic/agent/${user.id}/notifications`, (message) => {
          const notif = JSON.parse(message.body);
          pushNotif({
            type: notif.type || 'ASSIGNED',
            title: 'Phân công hội thoại',
            message: notif.message,
            conversationId: notif.conversationId,
          });
        });

        if (user.role === 'ADMIN' || user.role === 'MANAGER') {
          client.subscribe('/topic/tickets', (message) => {
            const ticket = JSON.parse(message.body);
            pushNotif({
              type: 'TICKET_CREATED',
              title: 'Ticket mới',
              message: `Ticket mới: "${ticket.title}" — Ưu tiên ${ticket.priority}`,
              ticketId: ticket.id,
            });
          });
        }

        client.subscribe('/topic/conversations', () => {
          // giữ chỗ cho realtime sau này
        });
      },
      onStompError: () => {},
    });

    client.activate();

    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }

    return () => client.deactivate();
  }, [user?.id, user?.role]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const toggleNotifs = () => {
    setShowNotifs((prev) => {
      const next = !prev;
      if (next) markAllRead();
      return next;
    });
  };

  const visibleNav = NAV.filter((item) => item.roles.includes(user?.role));

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h2>
            <span>Omni</span>CRM
          </h2>
          <p>Workspace đa kênh cho đội ngũ tư vấn, vận hành và quản trị.</p>
        </div>

        <nav className="sidebar-nav">
          {visibleNav.map(({ to, label, hint, icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <span>{icon}</span>
              <span className="nav-copy">
                <strong>{label}</strong>
                <small>{hint}</small>
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="avatar">{user?.fullName?.[0]?.toUpperCase() || 'U'}</div>
            <div>
              <div className="user-name">{user?.fullName || 'Unknown User'}</div>
              <div className="user-role">
                {roleMeta.emoji} {roleMeta.label}
              </div>
            </div>
            <button className="logout-btn" onClick={handleLogout} title="Đăng xuất" type="button">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <div className="main-content">
        <div className="app-header">
          <div className="header-intro">
            <span className="header-eyebrow">Omnichannel workspace</span>
            <strong>Xin chào, {user?.fullName?.split(' ')[0] || 'bạn'}.</strong>
            <small>Tập trung xử lý hội thoại, ticket và handoff trên cùng một không gian làm việc.</small>
          </div>

          <div className="app-header-actions">
            <span className={`role-pill ${roleMeta.tone}`}>
              {roleMeta.emoji} {user?.role || 'USER'}
            </span>

            <div style={{ position: 'relative' }}>
              <button className="icon-button" onClick={toggleNotifs} type="button" aria-label="Thông báo">
                🔔
                {unreadCount > 0 && <span className="notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </button>

              {showNotifs && (
                <div className="notifications-popover">
                  <div className="notifications-head">
                    <strong>
                      🔔 Thông báo {unreadCount > 0 && <span className="badge badge-open-ticket">{unreadCount}</span>}
                    </strong>
                    <button onClick={markAllRead} type="button">Đánh dấu đã đọc</button>
                  </div>

                  {notifications.length === 0 ? (
                    <div className="notifications-empty">
                      <span className="emoji">🔕</span>
                      Chưa có thông báo nào
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`notification-item${n.read ? '' : ' unread'}`}
                        onClick={() => {
                          setShowNotifs(false);
                          if (n.conversationId) navigate(`/conversations/${n.conversationId}`);
                          else if (n.ticketId) navigate('/tickets');
                        }}
                      >
                        <div className="notification-row">
                          <span className="notification-icon">{NOTIF_ICONS[n.type] || NOTIF_ICONS.DEFAULT}</span>
                          <span className="notification-message">{n.message}</span>
                        </div>
                        <div className="notification-time">{n.time}</div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <Outlet />
      </div>
    </div>
  );
}