import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    title: 'Conversation-first workspace',
    text: 'Đặt inbox, handoff và phản hồi của tư vấn viên làm trọng tâm thay vì cảm giác portal quản trị khô cứng.',
  },
  {
    title: 'Omnichannel inbox',
    text: 'Gom Webchat, Facebook, Zalo, Email và SMS vào cùng một luồng xử lý để giảm context switch.',
  },
  {
    title: 'Thiết kế sáng, hiện đại',
    text: 'Typography rõ hơn, spacing tốt hơn, bảng màu dễ dùng lâu cho đội ngũ trực vận hành cả ngày.',
  },
  {
    title: 'Tăng tốc thao tác',
    text: 'Thông tin được sắp đúng hierarchy để đọc nhanh hơn, phản hồi nhanh hơn và bớt mỏi mắt hơn.',
  },
];

export default function LoginPage() {
  const [form, setForm] = useState({ username: 'admin', password: 'admin123' });
  const [error, setError] = useState('');
  const { login, loading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const result = await login(form.username, form.password);
    if (result.success) navigate('/dashboard');
    else setError(result.error);
  };

  return (
    <div className="login-page">
      <div className="login-shell">
        <section className="login-showcase">
          <span className="login-badge">✨ Agent workspace refresh</span>
          <h1>
            Một <span>omnichannel workspace</span> đẹp hơn cho cả tư vấn viên lẫn quản trị.
          </h1>
          <p>
            Giao diện này được làm theo hướng conversation-first: rõ hierarchy, dễ scan, ít nặng mắt và ưu tiên
            những gì đội CSKH thực sự dùng mỗi ngày.
          </p>

          <div className="login-features">
            {FEATURES.map((item) => (
              <div className="login-feature" key={item.title}>
                <strong>{item.title}</strong>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="login-card">
          <div className="login-logo">
            <h2>
              <span>Omni</span>CRM
            </h2>
            <p>Đăng nhập vào không gian làm việc đa kênh cho đội tư vấn và vận hành.</p>
          </div>

          {error && <div className="error-msg">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Tên đăng nhập</label>
              <input
                className="form-control"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
                autoFocus
                placeholder="Nhập tài khoản"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Mật khẩu</label>
              <input
                type="password"
                className="form-control"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                placeholder="Nhập mật khẩu"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', minHeight: 48 }}
              disabled={loading}
            >
              {loading ? 'Đang đăng nhập…' : 'Đăng nhập vào hệ thống'}
            </button>
          </form>

          <p className="login-footer-note">Demo: admin / admin123 &nbsp;|&nbsp; agent1 / admin123</p>
        </div>
      </div>
    </div>
  );
}