CREATE TABLE owner_document_files (
    owner_id VARCHAR(64) NOT NULL REFERENCES owner_profiles(id) ON DELETE CASCADE,
    document_id VARCHAR(64) NOT NULL,
    content BYTEA NOT NULL,
    PRIMARY KEY (owner_id, document_id)
);
