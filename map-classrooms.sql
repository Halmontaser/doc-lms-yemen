-- Map classroom JSONs to lesson metadata
BEGIN;
UPDATE lessons SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"classroom_url": "/classrooms/class_sci8p1_u1l1.json"}'::jsonb WHERE id = '528f0edb-ee92-4a2e-93cb-ffc82e292673';
COMMIT;