# 🚀 Omnichannel CRM — SOA/Microservices + ESB

Hệ thống chăm sóc khách hàng đa kênh với kiến trúc Microservices + ESB.

## 📦 Kiến trúc tổng quan

```
Frontend (React :3000)
    │
    ▼
API Gateway (:8080)  ←── JWT Auth Filter
    │
    ├── Auth Service       (:8081)
    ├── Customer Service   (:8082)
    ├── Conversation Svc   (:8083)  ← WebSocket
    ├── Chatbot Service    (:8084)
    ├── Ticket Service     (:8085)
    ├── Notification Svc   (:8086)
    ├── Reporting Service  (:8087)
    └── Integration/ESB    (:8088)  ← Mock connectors
            │
            ├── Email Service      (:8089)
            ├── Facebook Connector (:8090) [MOCK]
            ├── Zalo Connector     (:8091) [MOCK]
            └── SMS Service        (:8092) [MOCK]

Infrastructure:
  PostgreSQL  (:5432)  — 8 schemas
  Kafka       (:9092)  — event bus
  MailHog     (:8025)  — email mock UI
  Redis       (:6379)  — future caching
```

## ⚡ Chạy nhanh

### Yêu cầu
- Docker Desktop ≥ 4.x
- Docker Compose v2

### Khởi động toàn bộ hệ thống

```bash
cd omnichannel-crm
docker compose up --build -d
```

Lần đầu build mất khoảng 5–10 phút (tải Maven dependencies).

### Kiểm tra trạng thái

```bash
docker compose ps
```

### Truy cập

| Service          | URL                          |
|------------------|------------------------------|
| Admin Portal     | http://localhost:3000        |
| API Gateway      | http://localhost:8080        |
| MailHog (email)  | http://localhost:8025        |
| Kafka (internal) | localhost:9092               |

### Đăng nhập demo

| Username  | Password   | Role    |
|-----------|------------|---------|
| admin     | admin123   | ADMIN   |
| agent1    | admin123   | AGENT   |
| manager1  | admin123   | MANAGER |

## 🔄 Luồng demo chính

### Luồng 1 — Webchat → Chatbot tự động
1. Vào **Admin Portal** → **Mô phỏng kênh**
2. Gửi tin nhắn từ kênh **Webchat**: "xin chào"
3. Chatbot tự động trả lời
4. Vào **Hội thoại** để xem

### Luồng 2 — Agent phản hồi
1. Vào **Hội thoại** → chọn một hội thoại
2. Nhập tin nhắn và nhấn **Gửi**
3. Tin nhắn xuất hiện với màu Agent (xanh)

### Luồng 3 — Tạo Ticket
1. Trong hội thoại → nhấn **Tạo Ticket**
2. Điền tiêu đề, mô tả, ưu tiên
3. Xem trong tab **Ticket**

### Luồng 4 — Facebook / Zalo mock
1. Vào **Mô phỏng kênh** → chọn **Facebook Messenger**
2. Nhập tên user và tin nhắn → **Gửi**
3. Hội thoại mới xuất hiện với kênh `FACEBOOK`

## 📡 API Endpoints chính

```bash
# Auth
POST   /api/auth/login
GET    /api/auth/users

# Customers
GET    /api/customers?page=0&size=20&search=xxx
POST   /api/customers
GET    /api/customers/{id}

# Conversations
GET    /api/conversations?status=OPEN
POST   /api/conversations
GET    /api/conversations/{id}/messages
POST   /api/conversations/{id}/messages
PUT    /api/conversations/{id}/assign
POST   /api/conversations/incoming

# Tickets
GET    /api/tickets?status=OPEN
POST   /api/tickets
PUT    /api/tickets/{id}
GET    /api/tickets/stats

# Chatbot
POST   /api/chatbot/ask
GET    /api/chatbot/faqs
POST   /api/chatbot/faqs

# Reports
GET    /api/reports/dashboard
GET    /api/reports/daily

# Mock channels
POST   /mock/facebook/webhook
POST   /mock/zalo/webhook
POST   /mock/webchat/message
```

## 🛑 Dừng hệ thống

```bash
docker compose down
# Xóa cả data volumes
docker compose down -v
```

## 🔧 Development (chạy từng service)

```bash
# Khởi động chỉ infrastructure
docker compose up postgres kafka mailhog redis -d

# Chạy service riêng lẻ (ví dụ auth-service)
cd auth-service
mvn spring-boot:run

# Frontend
cd frontend/admin-portal
npm install && npm start
```

## 📂 Cấu trúc thư mục

```
omnichannel-crm/
├── docker-compose.yml
├── init-db.sql
├── api-gateway/
├── auth-service/
├── customer-service/
├── conversation-service/
├── chatbot-service/
├── ticket-service/
├── notification-service/
├── reporting-service/
├── integration-service/     ← ESB/Integration Layer
├── email-service/
├── facebook-connector/      ← Mock
├── zalo-connector/          ← Mock
├── sms-service/             ← Mock
└── frontend/
    └── admin-portal/        ← React app
```

## 🏗️ Kafka Topics

| Topic               | Producer            | Consumer(s)                    |
|---------------------|---------------------|--------------------------------|
| `customer.created`  | customer-service    | —                              |
| `conversation.created` | conversation-service | —                           |
| `message.incoming`  | conversation-service | chatbot-service              |
| `chatbot.response`  | chatbot-service     | integration-service           |
| `message.sent`      | conversation-service | —                            |
| `ticket.created`    | ticket-service      | notification-service          |

## 🗄️ Database Schemas

| Schema                 | Service              |
|------------------------|----------------------|
| `auth_schema`          | auth-service         |
| `customer_schema`      | customer-service     |
| `conversation_schema`  | conversation-service |
| `ticket_schema`        | ticket-service       |
| `notification_schema`  | notification-service |
| `reporting_schema`     | reporting-service    |
| `integration_schema`   | integration-service, email-service, sms-service |
| `chatbot_schema`       | chatbot-service      |