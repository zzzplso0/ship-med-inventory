DROP INDEX idx_usage_ship_time;

CREATE INDEX idx_usage_ship_time ON tb_usage_record (ship_id, used_at, id);