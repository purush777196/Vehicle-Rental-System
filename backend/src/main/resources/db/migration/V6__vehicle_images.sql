CREATE TABLE vehicle_images (
    vehicle_id VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    image_id VARCHAR(36) NOT NULL,
    mime_type VARCHAR(16) NOT NULL,
    content BYTEA NOT NULL,
    PRIMARY KEY (vehicle_id, image_id)
);
