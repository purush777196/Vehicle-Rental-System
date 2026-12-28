-- PR 091: DriveSphere Backend Foundation
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS system_metadata (
    meta_key    VARCHAR(100) PRIMARY KEY,
    meta_value  VARCHAR(255) NOT NULL,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

INSERT INTO system_metadata (meta_key, meta_value)
VALUES ('project_id', 'TCMAJA1289'),
       ('application', 'DriveSphere'),
       ('schema_baseline', 'v1')
ON CONFLICT (meta_key) DO NOTHING;
