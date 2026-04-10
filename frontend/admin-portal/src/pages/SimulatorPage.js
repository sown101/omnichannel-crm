import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { conversationApi, mockApi } from '../services/api';

function ResultToast({ result, onClose }) {
  if (!result) return null;
  return (
    <div className={`toast toast-${result.type || 'success'}`} onClick={onClose} style={{ cursor: 'pointer' }}>
      {result.message}
    </div>
  );
}

function shortId(value) {
  if (!value) return '—';
  return String(value).slice(0, 8);
}

function FieldRenderer({ field, value, onChange }) {
  if (field.type === 'textarea') {
    return (
      <textarea
        className="form-control"
        rows={field.rows || 3}
        value={value || ''}
        onChange={(e) => onChange(field.key, e.target.value)}
        placeholder={field.placeholder}
      />
    );
  }

  if (field.type === 'select') {
    return (
      <select
        className="form-control"
        value={value || field.defaultValue || ''}
        onChange={(e) => onChange(field.key, e.target.value)}
      >
        {(field.options || []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  return (
    <input
      className="form-control"
      value={value || ''}
      onChange={(e) => onChange(field.key, e.target.value)}
      placeholder={field.placeholder}
    />
  );
}

function ChannelSimulatorCard({
  config,
  loading,
  result,
  onSend,
}) {
  const initialValues = useMemo(() => {
    const next = {};
    config.fields.forEach((field) => {
      if (field.defaultValue != null) next[field.key] = field.defaultValue;
    });
    return next;
  }, [config.fields]);

  const [values, setValues] = useState(initialValues);

  const setField = (key, val) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div
      className="channel-card"
      style={{
        borderColor: `${config.color}33`,
        boxShadow: `0 16px 30px ${config.color}10`,
      }}
    >
      <h4 style={{ color: config.color }}>
        <span style={{ fontSize: 22 }}>{config.icon}</span> {config.title}
      </h4>

      <div className="subtle-text" style={{ marginBottom: 16, lineHeight: 1.65 }}>
        {config.description}
      </div>

      <div className="panel-stack">
        {config.fields.map((field) => (
          <div className="form-group" key={field.key} style={{ marginBottom: 0 }}>
            <label className="form-label">{field.label}</label>
            <FieldRenderer
              field={field}
              value={values[field.key]}
              onChange={setField}
            />
          </div>
        ))}

        <button
          className="btn btn-primary"
          style={{
            background: `linear-gradient(135deg, ${config.color}, ${config.color})`,
            borderColor: config.color,
            justifyContent: 'center',
          }}
          disabled={loading}
          onClick={() => onSend(config.key, values)}
        >
          {loading ? 'Đang gửi…' : `📤 Mô phỏng ${config.title}`}
        </button>

        {result && (
          <div className={`alert ${result.ok ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: 0 }}>
            {result.ok ? (
              <>
                Gửi thành công. Hội thoại <strong>#{result.conversationId || '—'}</strong>
                {result.status ? ` · ${result.status}` : ''}
              </>
            ) : (
              <>Gửi thất bại: {result.error}</>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SimulatorPage() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState({});
  const [results, setResults] = useState({});
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useState(null);

  const pushHistory = (entry) => {
    setHistory((prev) => [entry, ...prev].slice(0, 8));
  };

  const sendThrough = async (channelKey, sender) => {
    setLoading((prev) => ({ ...prev, [channelKey]: true }));

    try {
      const res = await sender();
      const conversationId =
        res?.data?.conversation?.id ||
        res?.data?.id ||
        res?.data?.conversationId ||
        null;

      const status =
        res?.data?.status ||
        res?.data?.conversation?.status ||
        null;

      const payload = {
        ok: true,
        conversationId: conversationId ? shortId(conversationId) : null,
        status,
      };

      setResults((prev) => ({ ...prev, [channelKey]: payload }));
      pushHistory({
        id: Date.now(),
        channelKey,
        ok: true,
        conversationId: payload.conversationId,
        status,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      });
      setToast({
        type: 'success',
        message: `Đã gửi mô phỏng ${channelKey}. ${payload.conversationId ? `Hội thoại #${payload.conversationId}` : ''}`,
      });
    } catch (e) {
      const payload = {
        ok: false,
        error: e?.response?.data?.message || e.message || 'Unknown error',
      };
      setResults((prev) => ({ ...prev, [channelKey]: payload }));
      pushHistory({
        id: Date.now(),
        channelKey,
        ok: false,
        error: payload.error,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      });
      setToast({
        type: 'error',
        message: `Mô phỏng ${channelKey} thất bại.`,
      });
    } finally {
      setLoading((prev) => ({ ...prev, [channelKey]: false }));
    }
  };

  const createManualConversation = async (vals) => {
    const channelType = vals.channelType || 'WEBCHAT';
    const name = vals.name || 'Khách hàng mới';
    const externalUserId = vals.externalUserId || `manual_${Date.now()}`;
    const firstMessage = vals.message || 'Xin chào';

    const token = localStorage.getItem('token');

    const customerRes = await fetch(
      `/api/customers/channel/${channelType}/${externalUserId}?name=${encodeURIComponent(name)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!customerRes.ok) {
      throw new Error('Không thể tạo hoặc tìm khách hàng theo kênh');
    }

    const customer = await customerRes.json();

    return conversationApi.create({
      customerId: customer.id,
      channelType,
      subject: vals.subject || 'Hội thoại mô phỏng thủ công',
      firstMessage,
      senderType: 'CUSTOMER',
    });
  };

  const channelConfigs = [
    {
      key: 'webchat',
      icon: '🌐',
      title: 'Webchat',
      color: '#2563eb',
      description:
        'Mô phỏng một khách ghé website và gửi tin nhắn trực tiếp từ widget webchat.',
      fields: [
        {
          key: 'senderName',
          label: 'Tên khách',
          placeholder: 'Nguyễn Văn A',
        },
        {
          key: 'sessionId',
          label: 'Session ID',
          placeholder: 'Tự sinh nếu để trống',
        },
        {
          key: 'message',
          label: 'Tin nhắn',
          type: 'textarea',
          placeholder: 'Xin chào, tôi cần hỗ trợ về đơn hàng...',
        },
      ],
      execute: (vals) =>
        mockApi.webchatMessage({
          sessionId: vals.sessionId || `wc_${Date.now()}`,
          senderName: vals.senderName || 'Web Visitor',
          message: vals.message || 'Xin chào từ webchat',
        }),
    },
    {
      key: 'facebook',
      icon: '📘',
      title: 'Facebook Messenger',
      color: '#1877f2',
      description:
        'Mô phỏng tin nhắn đến từ Facebook Messenger để kiểm tra luồng nhận hội thoại.',
      fields: [
        {
          key: 'senderName',
          label: 'Tên user Facebook',
          placeholder: 'Facebook User',
        },
        {
          key: 'senderId',
          label: 'Sender ID',
          placeholder: 'fb_123456',
        },
        {
          key: 'message',
          label: 'Tin nhắn',
          type: 'textarea',
          placeholder: 'Hello from Facebook!',
        },
      ],
      execute: (vals) =>
        mockApi.facebookWebhook({
          senderId: vals.senderId || `fb_${Date.now()}`,
          senderName: vals.senderName || 'Facebook User',
          message: vals.message || 'Xin chào từ Facebook',
        }),
    },
    {
      key: 'zalo',
      icon: '💬',
      title: 'Zalo OA',
      color: '#0068ff',
      description:
        'Mô phỏng tin nhắn đến từ Zalo OA để xem hệ thống có route đúng vào inbox không.',
      fields: [
        {
          key: 'senderName',
          label: 'Tên user Zalo',
          placeholder: 'Zalo User',
        },
        {
          key: 'senderId',
          label: 'User ID Zalo',
          placeholder: 'zl_789',
        },
        {
          key: 'message',
          label: 'Tin nhắn',
          type: 'textarea',
          placeholder: 'Chào từ Zalo OA!',
        },
      ],
      execute: (vals) =>
        mockApi.zaloWebhook({
          senderId: vals.senderId || `zl_${Date.now()}`,
          senderName: vals.senderName || 'Zalo User',
          message: vals.message || 'Chào từ Zalo',
        }),
    },
    {
      key: 'manual',
      icon: '⌨️',
      title: 'Tạo hội thoại thủ công',
      color: '#10b981',
      description:
        'Dùng khi bạn muốn chủ động tạo customer + conversation để demo luồng tiếp nhận mà không qua webhook mock.',
      fields: [
        {
          key: 'channelType',
          label: 'Kênh',
          type: 'select',
          defaultValue: 'WEBCHAT',
          options: [
            { value: 'WEBCHAT', label: '🌐 WEBCHAT' },
            { value: 'FACEBOOK', label: '📘 FACEBOOK' },
            { value: 'ZALO', label: '💬 ZALO' },
            { value: 'EMAIL', label: '📧 EMAIL' },
            { value: 'SMS', label: '📱 SMS' },
          ],
        },
        {
          key: 'name',
          label: 'Tên khách hàng',
          placeholder: 'Khách hàng mới',
        },
        {
          key: 'externalUserId',
          label: 'External User ID',
          placeholder: 'manual_001',
        },
        {
          key: 'subject',
          label: 'Tiêu đề hội thoại',
          placeholder: 'Hội thoại mới từ simulator',
        },
        {
          key: 'message',
          label: 'Tin nhắn đầu tiên',
          type: 'textarea',
          placeholder: 'Nội dung đầu tiên của hội thoại...',
        },
      ],
      execute: createManualConversation,
    },
  ];

  const stats = useMemo(() => {
    const items = Object.values(results);
    return {
      channels: channelConfigs.length,
      success: items.filter((item) => item?.ok).length,
      failed: items.filter((item) => item && !item.ok).length,
      created: history.filter((item) => item.ok).length,
    };
  }, [results, history, channelConfigs.length]);

  return (
    <>
      <ResultToast result={toast} onClose={() => setToast(null)} />

      <div className="topbar">
        <h1>Simulator</h1>
        <div className="topbar-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/conversations')}>
            Mở inbox hội thoại
          </button>
        </div>
      </div>

      <div className="page-content">
        <section className="hero-panel">
          <div className="hero-grid">
            <div>
              <span className="hero-kicker">Channel simulator</span>
              <h2 className="hero-title">Một màn mô phỏng đủ đẹp để demo, đủ rõ để test luồng thật.</h2>
              <p className="hero-description">
                Trang này được làm lại theo hướng “demo workspace” chứ không còn cảm giác công cụ kỹ thuật rời rạc.
                Mỗi kênh là một khối rõ ràng, dễ nhập liệu, dễ bắn thử và dễ theo dõi kết quả tạo hội thoại.
              </p>

              <div className="hero-actions">
                <span className="badge badge-webchat">{stats.channels} kênh mô phỏng</span>
                <span className="badge badge-resolved">{stats.success} gửi thành công</span>
                <span className="badge badge-open-ticket">{stats.failed} lỗi</span>
              </div>
            </div>

            <div className="mini-stat-grid">
              <div className="mini-stat-card">
                <strong>{stats.channels}</strong>
                <span>luồng test có sẵn</span>
              </div>
              <div className="mini-stat-card">
                <strong>{stats.success}</strong>
                <span>kênh đã gửi ok</span>
              </div>
              <div className="mini-stat-card">
                <strong>{stats.failed}</strong>
                <span>lần gửi lỗi</span>
              </div>
              <div className="mini-stat-card">
                <strong>{stats.created}</strong>
                <span>lịch sử mô phỏng gần đây</span>
              </div>
            </div>
          </div>
        </section>

        <div className="conversation-workspace">
          <div className="workspace-main">
            <div className="simulator-grid">
              {channelConfigs.map((config) => (
                <ChannelSimulatorCard
                  key={config.key}
                  config={config}
                  loading={loading[config.key]}
                  result={results[config.key]}
                  onSend={(channelKey, values) =>
                    sendThrough(channelKey, () => config.execute(values))
                  }
                />
              ))}
            </div>
          </div>

          <aside className="workspace-sidebar">
            <div className="panel-card">
              <div className="panel-title">Lưu ý khi demo</div>
              <ul className="panel-list">
                <li>Webchat, Facebook và Zalo sẽ đi qua mock webhook để tạo incoming thật hơn.</li>
                <li>Luồng thủ công phù hợp khi bạn muốn chủ động dựng customer và conversation nhanh.</li>
                <li>Sau khi gửi, bạn có thể mở ngay màn hội thoại để kiểm tra route, bot reply và assignment.</li>
              </ul>
            </div>

            <div className="panel-card">
              <div className="panel-title">Lịch sử mô phỏng gần đây</div>
              <div className="panel-stack">
                {history.length === 0 ? (
                  <div className="subtle-text">Chưa có lượt mô phỏng nào.</div>
                ) : (
                  history.map((item) => (
                    <div key={item.id} className="info-row" style={{ alignItems: 'flex-start' }}>
                      <div>
                        <span style={{ display: 'block', marginBottom: 6 }}>
                          {item.channelKey.toUpperCase()}
                        </span>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <span className={`badge ${item.ok ? 'badge-resolved' : 'badge-open-ticket'}`}>
                            {item.ok ? 'Thành công' : 'Lỗi'}
                          </span>
                          {item.conversationId && (
                            <span className="badge badge-webchat">#{item.conversationId}</span>
                          )}
                        </div>
                      </div>
                      <strong>{item.time}</strong>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="panel-card">
              <div className="panel-title">Hướng kiểm tra nhanh</div>
              <div className="quick-actions">
                <button className="btn btn-primary" onClick={() => navigate('/conversations')}>
                  Xem queue hội thoại
                </button>
                <button className="btn btn-secondary" onClick={() => navigate('/dashboard')}>
                  Về dashboard
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}