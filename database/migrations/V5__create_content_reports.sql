CREATE TABLE IF NOT EXISTS content_reports (
    id BIGSERIAL PRIMARY KEY,
    reported_comment_id BIGINT REFERENCES comments(id) ON DELETE SET NULL,
    reporter_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reviewed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decision_title VARCHAR(200) NOT NULL,
    comment_author_name VARCHAR(100) NOT NULL,
    comment_text TEXT NOT NULL,
    reason VARCHAR(40) NOT NULL,
    details TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP,
    CONSTRAINT uk_content_report_comment_reporter
        UNIQUE (reported_comment_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_content_reports_status_created
    ON content_reports (status, created_at);
