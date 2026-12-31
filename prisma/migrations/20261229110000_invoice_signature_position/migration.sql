INSERT INTO pod_templates (id, x, y, width, height, "updatedAt")
VALUES ('default', 0.15, 0.78, 0.42, 0.12, CURRENT_TIMESTAMP)
ON CONFLICT (id) DO NOTHING;
