-- PR 093: Audit log table for sensitive administrative actions
CREATE TABLE IF NOT EXISTS audit_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id    UUID,
    actor_email VARCHAR(160) NOT NULL,
    actor_role  VARCHAR(40)  NOT NULL,
    action      VARCHAR(80)  NOT NULL,
    target_type VARCHAR(60)  NOT NULL,
    target_id   VARCHAR(100) NOT NULL,
    details     TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON audit_logs(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
