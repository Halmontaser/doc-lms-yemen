-- Add external_simulator and internal_simulator activity types
INSERT INTO activity_types (name, schema, capabilities) VALUES 
('external_simulator', '{"url": "string?", "html": "string?"}', '{"iframe": true, "scoring": false}'),
('internal_simulator', '{"js_url": "string?", "js_code": "string?"}', '{"iframe": true, "scoring": false}');
