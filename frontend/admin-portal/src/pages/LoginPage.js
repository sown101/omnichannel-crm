import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    title: 'Hội thoại tập trung',
    text: 'Theo dõi inbox từ nhiều kênh trong cùng một luồng xử lý.',
  },
  {
    title: 'Làm việc đa kênh',
    text: 'Hỗ trợ Webchat, Facebook, Zalo, Email và SMS trên cùng workspace.',
  },
  {
    title: 'Xử lý nhanh hơn',
    text: 'Giảm thao tác chuyển màn hình khi làm việc với khách hàng và ticket.',
  },
  {
    title: 'Theo dõi vận hành',
    text: 'Kiểm soát chatbot, báo cáo và trạng thái xử lý ngay trên hệ thống.',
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
          <span className="login-badge">✨ Omnichannel workspace</span>
          <h1>
            Một <span>omnichannel workspace</span> - không gian làm việc đa kênh tập trung cho chăm sóc khách hàng.
          </h1>
          <p>
            Tập trung hội thoại, khách hàng, ticket và chatbot trong cùng một nơi để theo dõi và xử lý nhanh hơn.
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
            <p>Đăng nhập vào không gian làm việc đa kênh</p>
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