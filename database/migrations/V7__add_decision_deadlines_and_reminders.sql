ALTER TABLE decisions
ADD COLUMN deadline TIMESTAMP;

ALTER TABLE decisions
ADD COLUMN reminder_sent BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX idx_decisions_deadline_reminder
ON decisions(deadline)
WHERE reminder_sent = FALSE AND deadline IS NOT NULL;
