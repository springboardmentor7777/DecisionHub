
-- Milestone 3: Audit logs

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id BIGINT,
    description TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- File attachment metadata

CREATE TABLE IF NOT EXISTS file_attachments (
    id BIGSERIAL PRIMARY KEY,
    uploaded_by BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    decision_id BIGINT REFERENCES decisions(id) ON DELETE CASCADE,
    comment_id BIGINT REFERENCES comments(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    content_type VARCHAR(100),
    file_size BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_attachment_size
        CHECK (file_size IS NULL OR file_size >= 0),
    CONSTRAINT chk_attachment_parent
        CHECK (decision_id IS NOT NULL OR comment_id IS NOT NULL)
);

-- Performance indexes

CREATE INDEX IF NOT EXISTS idx_comments_parent
    ON comments(parent_comment_id);

CREATE INDEX IF NOT EXISTS idx_comments_decision_created
    ON comments(decision_id, created_at);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
    ON notifications(user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created
    ON audit_logs(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
    ON audit_logs(entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_attachments_decision
    ON file_attachments(decision_id);

CREATE INDEX IF NOT EXISTS idx_attachments_comment
    ON file_attachments(comment_id);
