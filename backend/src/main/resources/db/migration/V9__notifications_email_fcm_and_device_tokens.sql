-- Phase 4: User device tokens for FCM push notifications and outbound delivery tracking (Email + FCM)

CREATE TABLE IF NOT EXISTS user_device_tokens (
    token_id      BIGSERIAL PRIMARY KEY,
    user_id       BIGINT       NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    fcm_token     VARCHAR(512) NOT NULL UNIQUE,
    platform      VARCHAR(20)  NOT NULL DEFAULT 'WEB',
    device_name   VARCHAR(100),
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP,
    last_used_at  TIMESTAMP,
    CONSTRAINT chk_user_device_tokens_platform CHECK (platform IN ('WEB', 'ANDROID', 'IOS'))
);

CREATE INDEX IF NOT EXISTS idx_user_device_tokens_user_active
    ON user_device_tokens(user_id, is_active);

CREATE TABLE IF NOT EXISTS notification_deliveries (
    delivery_id      BIGSERIAL PRIMARY KEY,
    notification_id  BIGINT      NOT NULL UNIQUE REFERENCES notifications(notification_id) ON DELETE CASCADE,
    event_type       VARCHAR(50) NOT NULL DEFAULT 'GENERAL',
    reference_type   VARCHAR(30),
    reference_id     BIGINT,
    email_status     VARCHAR(20) NOT NULL DEFAULT 'SKIPPED',
    push_status      VARCHAR(20) NOT NULL DEFAULT 'SKIPPED',
    retry_count      INT         NOT NULL DEFAULT 0,
    last_error       TEXT,
    delivered_at     TIMESTAMP,
    created_at       TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP,
    CONSTRAINT chk_notification_deliveries_email_status CHECK (email_status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED')),
    CONSTRAINT chk_notification_deliveries_push_status CHECK (push_status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED'))
);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_event_type
    ON notification_deliveries(event_type);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_status
    ON notification_deliveries(email_status, push_status);
