
CREATE TABLE IF NOT EXISTS audit_logs (
    entry_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    level VARCHAR(10) NOT NULL,
    initiator VARCHAR(255) NOT NULL,
    source_zone VARCHAR(50) NOT NULL DEFAULT 'INTERNAL',
    endpoint_method VARCHAR(255),
    action_summary TEXT NOT NULL,
    raw_payload TEXT
);

CREATE INDEX idx_audit_logs_recorded_at
    ON audit_logs (recorded_at DESC);

CREATE INDEX idx_audit_logs_level
    ON audit_logs (level);

CREATE INDEX idx_audit_logs_initiator
    ON audit_logs (initiator);
