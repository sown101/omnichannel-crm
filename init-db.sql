-- ============================================
-- OMNICHANNEL CRM - DATABASE INITIALIZATION
-- ============================================
-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- Create schemas
CREATE SCHEMA IF NOT EXISTS auth_schema;
CREATE SCHEMA IF NOT EXISTS customer_schema;
CREATE SCHEMA IF NOT EXISTS conversation_schema;
CREATE SCHEMA IF NOT EXISTS ticket_schema;
CREATE SCHEMA IF NOT EXISTS notification_schema;
CREATE SCHEMA IF NOT EXISTS reporting_schema;
CREATE SCHEMA IF NOT EXISTS integration_schema;
CREATE SCHEMA IF NOT EXISTS chatbot_schema;

-- ============================================
-- AUTH SCHEMA
-- ============================================
CREATE TABLE IF NOT EXISTS auth_schema.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE,
    role VARCHAR(20) NOT NULL DEFAULT 'AGENT',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_schema.refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    token VARCHAR(500) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Default admin user (password: admin123)
INSERT INTO auth_schema.users (id, username, password_hash, full_name, email, role, status)
VALUES 
    ('00000000-0000-0000-0000-000000000001', 'admin', '$2b$10$ThJfZnX7FOC/NE5vNO894e9Z4M5iYu1AopbpiznUrc7u8pH4zHD4m', 'System Admin', 'admin@crm.com', 'ADMIN', 'ACTIVE'),
    ('00000000-0000-0000-0000-000000000002', 'agent1', '$2b$10$ThJfZnX7FOC/NE5vNO894e9Z4M5iYu1AopbpiznUrc7u8pH4zHD4m', 'Agent Nguyen Van A', 'agent1@crm.com', 'AGENT', 'ACTIVE'),
    ('00000000-0000-0000-0000-000000000003', 'manager1', '$2b$10$ThJfZnX7FOC/NE5vNO894e9Z4M5iYu1AopbpiznUrc7u8pH4zHD4m', 'Manager Tran Thi B', 'manager1@crm.com', 'MANAGER', 'ACTIVE')
ON CONFLICT DO NOTHING;

-- ============================================
-- CUSTOMER SCHEMA
-- ============================================
CREATE TABLE IF NOT EXISTS customer_schema.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    avatar_url TEXT,
    source VARCHAR(30) DEFAULT 'WEBCHAT',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_schema.customer_channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL,
    channel_type VARCHAR(30) NOT NULL,
    external_user_id VARCHAR(100) NOT NULL,
    external_username VARCHAR(100),
    external_email VARCHAR(100),
    external_phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(channel_type, external_user_id)
);

-- Sample customers
INSERT INTO customer_schema.customers (id, full_name, email, phone, source)
VALUES
    ('10000000-0000-0000-0000-000000000001', 'Nguyen Van Khach', 'khach1@example.com', '0901234567', 'WEBCHAT'),
    ('10000000-0000-0000-0000-000000000002', 'Tran Thi Lan', 'lan@example.com', '0912345678', 'EMAIL'),
    ('10000000-0000-0000-0000-000000000003', 'Le Van Minh', 'minh@example.com', '0923456789', 'FACEBOOK')
ON CONFLICT DO NOTHING;

-- ============================================
-- CONVERSATION SCHEMA
-- ============================================
CREATE TABLE IF NOT EXISTS conversation_schema.conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL,
    channel_type VARCHAR(30) NOT NULL,
    subject VARCHAR(255),
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    assigned_user_id UUID,
    last_message_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_schema.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL,
    sender_type VARCHAR(30) NOT NULL,
    sender_id UUID,
    channel_type VARCHAR(30) NOT NULL,
    message_type VARCHAR(30) NOT NULL DEFAULT 'TEXT',
    content TEXT NOT NULL,
    external_message_id VARCHAR(100),
    delivery_status VARCHAR(30) DEFAULT 'SENT',
    sent_at TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_schema.conversation_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL,
    user_id UUID NOT NULL,
    note_content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_conversations_customer ON conversation_schema.conversations(customer_id);
CREATE INDEX idx_conversations_status ON conversation_schema.conversations(status);
CREATE INDEX idx_messages_conversation ON conversation_schema.messages(conversation_id);

-- ============================================
-- TICKET SCHEMA
-- ============================================
CREATE TABLE IF NOT EXISTS ticket_schema.tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL,
    conversation_id UUID,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    assigned_user_id UUID,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    closed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ticket_schema.ticket_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL,
    user_id UUID NOT NULL,
    comment_content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ticket_schema.ticket_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL,
    field_name VARCHAR(50),
    old_value VARCHAR(255),
    new_value VARCHAR(255),
    changed_by UUID,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- NOTIFICATION SCHEMA
-- ============================================
CREATE TABLE IF NOT EXISTS notification_schema.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(30) NOT NULL,
    target VARCHAR(100) NOT NULL,
    title VARCHAR(255),
    content TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    related_entity_type VARCHAR(50),
    related_entity_id UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    sent_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notification_schema.notification_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_code VARCHAR(50) UNIQUE NOT NULL,
    channel_type VARCHAR(30),
    title_template VARCHAR(255),
    content_template TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO notification_schema.notification_templates (template_code, channel_type, title_template, content_template)
VALUES
    ('TICKET_CREATED', 'EMAIL', 'Ticket #{ticketId} đã được tạo', 'Xin chào {agentName}, ticket "{title}" đã được phân công cho bạn.'),
    ('CONVERSATION_ASSIGNED', 'EMAIL', 'Hội thoại mới được phân công', 'Bạn có hội thoại mới từ khách hàng {customerName}.'),
    ('TICKET_RESOLVED', 'EMAIL', 'Ticket #{ticketId} đã được giải quyết', 'Ticket "{title}" đã được đóng.')
ON CONFLICT DO NOTHING;

-- ============================================
-- REPORTING SCHEMA
-- ============================================
CREATE TABLE IF NOT EXISTS reporting_schema.daily_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_date DATE NOT NULL,
    total_customers INT DEFAULT 0,
    total_conversations INT DEFAULT 0,
    open_tickets INT DEFAULT 0,
    closed_tickets INT DEFAULT 0,
    bot_handled_conversations INT DEFAULT 0,
    agent_handled_conversations INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(report_date)
);

CREATE TABLE IF NOT EXISTS reporting_schema.channel_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_date DATE NOT NULL,
    channel_type VARCHAR(30),
    message_count INT DEFAULT 0,
    conversation_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- INTEGRATION SCHEMA
-- ============================================
CREATE TABLE IF NOT EXISTS integration_schema.integration_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trace_id VARCHAR(100),
    channel_type VARCHAR(30),
    direction VARCHAR(20),
    payload TEXT,
    status VARCHAR(20),
    error_message TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS integration_schema.message_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_channel VARCHAR(30),
    source_field VARCHAR(100),
    target_field VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS integration_schema.email_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    direction VARCHAR(20),
    from_email VARCHAR(100),
    to_email VARCHAR(100),
    subject VARCHAR(255),
    content TEXT,
    status VARCHAR(30) DEFAULT 'PENDING',
    related_conversation_id UUID,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS integration_schema.sms_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone_number VARCHAR(20),
    message_content TEXT,
    status VARCHAR(30) DEFAULT 'PENDING',
    provider_message_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- CHATBOT SCHEMA
-- ============================================
CREATE TABLE IF NOT EXISTS chatbot_schema.chatbot_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID,
    message_id UUID,
    intent VARCHAR(100),
    question TEXT,
    answer TEXT,
    confidence_score DECIMAL(5,2),
    handled BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chatbot_schema.faq_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_pattern VARCHAR(255) NOT NULL,
    answer_template TEXT NOT NULL,
    intent VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Sample FAQ entries
INSERT INTO chatbot_schema.faq_entries (question_pattern, answer_template, intent)
VALUES
    ('xin chào|hello|hi|chào', 'Xin chào! Tôi là trợ lý ảo của CRM. Tôi có thể giúp gì cho bạn hôm nay?', 'GREETING'),
    ('giờ làm việc|mấy giờ|thời gian', 'Chúng tôi làm việc từ 8:00 - 17:30, thứ 2 đến thứ 6. Ngoài giờ, bạn có thể để lại tin nhắn và chúng tôi sẽ phản hồi sớm nhất.', 'WORKING_HOURS'),
    ('giá|giá cả|bao nhiêu tiền|chi phí', 'Để được tư vấn về giá cả chi tiết, vui lòng liên hệ với nhân viên của chúng tôi. Bạn có muốn tôi kết nối bạn với nhân viên tư vấn không?', 'PRICING'),
    ('hỗ trợ|support|khiếu nại|vấn đề', 'Tôi rất tiếc khi bạn gặp vấn đề. Hãy mô tả vấn đề của bạn và tôi sẽ chuyển đến bộ phận hỗ trợ ngay.', 'SUPPORT'),
    ('cảm ơn|thank you|thanks', 'Cảm ơn bạn đã liên hệ! Chúc bạn có một ngày tốt lành. Nếu cần hỗ trợ thêm, đừng ngần ngại nhắn tin cho chúng tôi.', 'THANKS'),
    ('địa chỉ|ở đâu|văn phòng', 'Văn phòng chúng tôi tại: 123 Nguyễn Huệ, Q.1, TP.HCM. Bạn có thể đến gặp trực tiếp hoặc đặt lịch hẹn qua hệ thống.', 'ADDRESS'),
    ('sản phẩm|dịch vụ|có gì', 'Chúng tôi cung cấp đa dạng sản phẩm và dịch vụ. Bạn quan tâm đến lĩnh vực nào? Tôi sẽ tư vấn chi tiết hơn.', 'PRODUCTS'),
    ('tạm biệt|bye|goodbye', 'Tạm biệt! Rất vui được phục vụ bạn. Hẹn gặp lại!', 'GOODBYE')
ON CONFLICT DO NOTHING;