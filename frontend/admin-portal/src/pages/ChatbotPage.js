import React, { useEffect, useMemo, useState } from 'react';
import { chatbotApi } from '../services/api';

function formatDateTime(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return value;
  }
}

function confidenceLabel(value) {
  const score = Number(value || 0);
  if (score >= 0.85) return 'Rất cao';
  if (score >= 0.65) return 'Tốt';
  if (score >= 0.4) return 'Trung bình';
  return 'Thấp';
}

function TestResultCard({ result }) {
  if (!result) return null;

  return (
    <div className="panel-card">
      <div className="panel-title">Kết quả gần nhất</div>

      <div className="panel-stack">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="badge badge-webchat">Intent: {result.intent || 'UNKNOWN'}</span>
          <span className={`badge ${result.handled ? 'badge-resolved' : 'badge-open-ticket'}`}>
            {result.handled ? 'Đã xử lý' : 'Cần handoff'}
          </span>
          <span className="badge badge-medium">
            Độ tự tin: {Math.round((result.confidence || 0) * 100)}% · {confidenceLabel(result.confidence)}
          </span>
        </div>

        <div
          style={{
            background: 'rgba(248, 250, 252, 0.92)',
            border: '1px solid rgba(148, 163, 184, 0.12)',
            borderRadius: 18,
            padding: 16,
            lineHeight: 1.7,
            color: '#334155',
            fontSize: 14,
          }}
        >
          <strong style={{ display: 'block', marginBottom: 8 }}>🤖 Phản hồi:</strong>
          {result.answer}
        </div>
      </div>
    </div>
  );
}

function CreateFaqModal({ open, onClose, onSaved }) {
  const [form, setForm] = useState({
    intent: '',
    questionPattern: '',
    answerTemplate: '',
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      intent: '',
      questionPattern: '',
      answerTemplate: '',
      isActive: true,
    });
  }, [open]);

  if (!open) return null;

  const save = async () => {
    if (!form.questionPattern.trim() || !form.answerTemplate.trim()) return;
    setSaving(true);
    try {
      await chatbotApi.createFaq({
        ...form,
        intent: form.intent.trim() || null,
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
          <h3>➕ Tạo FAQ mới</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <div className="alert alert-info">
            Pattern được ngăn cách bằng dấu <strong>|</strong>. Ví dụ: <strong>xin chào|hello|hi|chào bạn</strong>
          </div>

          <div className="form-group">
            <label className="form-label">Intent</label>
            <input
              className="form-control"
              value={form.intent}
              onChange={(e) => setForm((prev) => ({ ...prev, intent: e.target.value }))}
              placeholder="Ví dụ: GREETING, PRICING, SHIPPING..."
            />
          </div>

          <div className="form-group">
            <label className="form-label">Pattern từ khoá *</label>
            <input
              className="form-control"
              value={form.questionPattern}
              onChange={(e) => setForm((prev) => ({ ...prev, questionPattern: e.target.value }))}
              placeholder="xin chào|hello|hi|chào"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Câu trả lời *</label>
            <textarea
              className="form-control"
              rows={5}
              value={form.answerTemplate}
              onChange={(e) => setForm((prev) => ({ ...prev, answerTemplate: e.target.value }))}
              placeholder="Nhập nội dung chatbot sẽ trả lời..."
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Trạng thái</label>
            <select
              className="form-control"
              value={String(form.isActive)}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, isActive: e.target.value === 'true' }))
              }
            >
              <option value="true">Hoạt động</option>
              <option value="false">Tạm tắt</option>
            </select>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button
            className="btn btn-primary"
            onClick={save}
            disabled={saving || !form.questionPattern.trim() || !form.answerTemplate.trim()}
          >
            {saving ? 'Đang tạo…' : 'Tạo FAQ'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ChatbotPage() {
  const [tab, setTab] = useState('library');
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [testMsg, setTestMsg] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testHistory, setTestHistory] = useState([]);
  const [toast, setToast] = useState(null);

  const quickTests = [
    'xin chào',
    'giờ làm việc của bên mình',
    'bên bạn có hỗ trợ giao hàng không',
    'giá sản phẩm như thế nào',
    'làm sao để liên hệ hỗ trợ',
    'cảm ơn bạn',
  ];

  const loadFaqs = async () => {
    setLoading(true);
    try {
      const res = await chatbotApi.getFaqs();
      setFaqs(res.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFaqs();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const visibleFaqs = useMemo(() => {
    return faqs.filter((faq) => {
      const matchesStatus =
        !statusFilter ||
        (statusFilter === 'active' && faq.isActive) ||
        (statusFilter === 'inactive' && !faq.isActive);

      const haystack = [
        faq.intent,
        faq.questionPattern,
        faq.answerTemplate,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch =
        !search.trim() || haystack.includes(search.trim().toLowerCase());

      return matchesStatus && matchesSearch;
    });
  }, [faqs, search, statusFilter]);

  const faqSummary = useMemo(() => {
    const intents = new Set(faqs.map((faq) => faq.intent).filter(Boolean));
    return {
      total: faqs.length,
      active: faqs.filter((faq) => faq.isActive).length,
      inactive: faqs.filter((faq) => !faq.isActive).length,
      intents: intents.size,
    };
  }, [faqs]);

  const intentBreakdown = useMemo(() => {
    const grouped = faqs.reduce((acc, faq) => {
      const key = faq.intent || 'UNCLASSIFIED';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    return Object.entries(grouped)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [faqs]);

  const testBot = async (messageOverride) => {
    const message = (messageOverride ?? testMsg).trim();
    if (!message) return;

    setTesting(true);
    try {
      const res = await chatbotApi.ask({ message });
      const payload = res.data;
      setTestResult(payload);
      setTestHistory((prev) => [
        {
          id: Date.now(),
          question: message,
          ...payload,
        },
        ...prev,
      ].slice(0, 6));
      setTestMsg(message);
    } finally {
      setTesting(false);
    }
  };

  const deleteFaq = async (id) => {
    if (!window.confirm('Xóa FAQ này?')) return;
    await chatbotApi.deleteFaq(id);
    await loadFaqs();
    setToast({ type: 'success', message: 'Đã xóa FAQ.' });
  };

  return (
    <>
      {toast && <div className={`toast toast-${toast.type || 'success'}`}>{toast.message}</div>}

      <CreateFaqModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSaved={async () => {
          await loadFaqs();
          setToast({ type: 'success', message: 'Đã tạo FAQ mới.' });
        }}
      />

      <div className="topbar">
        <h1>Chatbot / FAQ</h1>
        <div className="topbar-actions">
          <button className="btn btn-secondary btn-sm" onClick={loadFaqs}>
            Làm mới
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
            ➕ Thêm FAQ
          </button>
        </div>
      </div>

      <div className="page-content">
        <section className="hero-panel">
          <div className="hero-grid">
            <div>
              <span className="hero-kicker">Bot workspace</span>
              <h2 className="hero-title">Quản lý tri thức bot theo cách dễ đọc và dễ test hơn.</h2>
              <p className="hero-description">
                Màn này được làm lại theo hướng “vừa cấu hình vừa kiểm thử” trong cùng một không gian.
                Bạn có thể rà nhanh thư viện FAQ, xem nhóm intent nổi bật và test phản hồi bot ngay lập tức
                mà không bị cảm giác một trang quản trị quá kỹ thuật.
              </p>

              <div className="hero-actions">
                <div className="search-bar" style={{ minWidth: 320 }}>
                  <span>🔎</span>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm theo intent, pattern, câu trả lời..."
                  />
                </div>

                <select
                  className="filter-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="active">Chỉ đang hoạt động</option>
                  <option value="inactive">Chỉ đang tắt</option>
                </select>
              </div>
            </div>

            <div className="mini-stat-grid">
              <div className="mini-stat-card">
                <strong>{faqSummary.total}</strong>
                <span>FAQ đang có trong thư viện</span>
              </div>
              <div className="mini-stat-card">
                <strong>{faqSummary.active}</strong>
                <span>đang hoạt động</span>
              </div>
              <div className="mini-stat-card">
                <strong>{faqSummary.inactive}</strong>
                <span>đang tắt</span>
              </div>
              <div className="mini-stat-card">
                <strong>{faqSummary.intents}</strong>
                <span>nhóm intent khác nhau</span>
              </div>
            </div>
          </div>
        </section>

        <div className="tabs">
          <button
            className={`tab ${tab === 'library' ? 'active' : ''}`}
            onClick={() => setTab('library')}
          >
            📚 Thư viện FAQ
          </button>
          <button
            className={`tab ${tab === 'playground' ? 'active' : ''}`}
            onClick={() => setTab('playground')}
          >
            🧪 Playground kiểm thử
          </button>
        </div>

        {tab === 'library' && (
          <div className="conversation-workspace">
            <div className="workspace-main">
              <div className="card">
                <div className="card-header">
                  <h3>Danh sách FAQ</h3>
                  <div className="queue-toolbar">
                    <span className="badge badge-open">{visibleFaqs.length} mục phù hợp</span>
                  </div>
                </div>

                <div className="card-body">
                  {loading ? (
                    <div className="spinner" />
                  ) : visibleFaqs.length === 0 ? (
                    <div className="empty-state">
                      <p>Chưa có FAQ phù hợp với bộ lọc hiện tại.</p>
                    </div>
                  ) : (
                    <div className="queue-list">
                      {visibleFaqs.map((faq) => (
                        <div key={faq.id} className="conversation-queue-item">
                          <div className="queue-item-top">
                            <div>
                              <div className="queue-item-name">{faq.intent || 'UNCLASSIFIED'}</div>
                              <div className="queue-item-meta">
                                Tạo lúc {formatDateTime(faq.createdAt)}
                              </div>
                            </div>

                            <span className={`badge ${faq.isActive ? 'badge-resolved' : 'badge-open-ticket'}`}>
                              {faq.isActive ? 'Hoạt động' : 'Tạm tắt'}
                            </span>
                          </div>

                          <div className="queue-item-preview">
                            <strong>Pattern:</strong> {faq.questionPattern}
                          </div>

                          <div
                            style={{
                              marginTop: 12,
                              color: '#334155',
                              lineHeight: 1.7,
                              fontSize: 14,
                            }}
                          >
                            <strong>Trả lời:</strong> {faq.answerTemplate}
                          </div>

                          <div className="queue-item-footer">
                            <div className="queue-item-stats">
                              <span className="subtle-text">
                                {faq.questionPattern?.split('|').filter(Boolean).length || 0} từ khóa
                              </span>
                            </div>

                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => deleteFaq(faq.id)}
                            >
                              Xóa
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <aside className="workspace-sidebar">
              <div className="panel-card">
                <div className="panel-title">Intent nổi bật</div>
                <div className="panel-stack">
                  {intentBreakdown.length === 0 ? (
                    <div className="subtle-text">Chưa có dữ liệu intent.</div>
                  ) : (
                    intentBreakdown.map(([intent, count]) => (
                      <div key={intent} className="info-row">
                        <span>{intent}</span>
                        <strong>{count} FAQ</strong>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="panel-card">
                <div className="panel-title">Cách bot đang hoạt động</div>
                <ul className="panel-list">
                  <li>Bot ưu tiên dò pattern FAQ trước để phản hồi nhanh và rẻ.</li>
                  <li>Nếu FAQ không khớp, hệ thống mới fallback sang AI để tạo câu trả lời.</li>
                  <li>Nếu vẫn không xử lý được, bot trả về hướng handoff cho nhân viên tư vấn.</li>
                </ul>
              </div>
            </aside>
          </div>
        )}

        {tab === 'playground' && (
          <div className="conversation-workspace">
            <div className="workspace-main">
              <div className="card">
                <div className="card-header">
                  <h3>Playground kiểm thử</h3>
                </div>

                <div className="card-body">
                  <div className="form-group">
                    <label className="form-label">Nhập câu hỏi để test bot</label>
                    <div className="chat-input-area" style={{ padding: 0, borderTop: 'none', background: 'transparent' }}>
                      <textarea
                        rows={3}
                        value={testMsg}
                        onChange={(e) => setTestMsg(e.target.value)}
                        placeholder="Ví dụ: bên mình có hỗ trợ giao hàng vào cuối tuần không?"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            testBot();
                          }
                        }}
                      />
                      <button
                        className="btn btn-primary"
                        onClick={() => testBot()}
                        disabled={testing || !testMsg.trim()}
                      >
                        {testing ? 'Đang test…' : 'Test bot'}
                      </button>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Test nhanh</label>
                    <div className="queue-toolbar">
                      {quickTests.map((q) => (
                        <button
                          key={q}
                          className="btn btn-secondary btn-sm"
                          onClick={() => testBot(q)}
                          disabled={testing}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 18 }}>
                <TestResultCard result={testResult} />
              </div>
            </div>

            <aside className="workspace-sidebar">
              <div className="panel-card">
                <div className="panel-title">Lịch sử test gần đây</div>
                <div className="panel-stack">
                  {testHistory.length === 0 ? (
                    <div className="subtle-text">Chưa có lượt test nào.</div>
                  ) : (
                    testHistory.map((item) => (
                      <div key={item.id} className="info-row" style={{ alignItems: 'flex-start' }}>
                        <div>
                          <span style={{ display: 'block', marginBottom: 6 }}>
                            {item.question}
                          </span>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <span className="badge badge-webchat">{item.intent || 'UNKNOWN'}</span>
                            <span className={`badge ${item.handled ? 'badge-resolved' : 'badge-open-ticket'}`}>
                              {item.handled ? 'Handled' : 'Fallback'}
                            </span>
                          </div>
                        </div>
                        <strong>{Math.round((item.confidence || 0) * 100)}%</strong>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="panel-card">
                <div className="panel-title">Gợi ý kiểm thử</div>
                <ul className="panel-list">
                  <li>Thử cả câu ngắn, câu dài và câu có cách diễn đạt gần nghĩa.</li>
                  <li>Ưu tiên test các intent phổ biến như chào hỏi, giá, giao hàng, hỗ trợ.</li>
                  <li>Nếu confidence thấp nhưng vẫn handled, nên rà lại pattern để giảm match sai.</li>
                </ul>
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}