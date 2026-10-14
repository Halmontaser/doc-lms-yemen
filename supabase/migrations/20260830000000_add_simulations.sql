-- Simulations catalog + many-to-many lesson linking.
-- A simulation can be attached to more than one lesson.

CREATE TABLE IF NOT EXISTS simulations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sim_key text UNIQUE NOT NULL,          -- e.g. 'phet:acid-base-solutions'
  source text NOT NULL DEFAULT 'phet' CHECK (source IN ('phet', 'bucket', 'external')),
  title text,                            -- localized (Arabic-first, English fallback)
  description text,
  subject text,                          -- comma-separated: physics,chemistry,biology,math
  grade_low int,                         -- 0=Elementary 1=Middle 2=High 3=University
  grade_high int,
  url text,                              -- embed URL (localized _ar.html when available)
  bucket_path text,                      -- local/bucket path for source='bucket'
  doc_url text,                          -- teacher guide / docs (if any)
  learning_goals text,
  is_published boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_simulations_subject ON simulations(subject);
CREATE INDEX IF NOT EXISTS idx_simulations_source ON simulations(source);

-- Many-to-many: one simulation may belong to many lessons.
CREATE TABLE IF NOT EXISTS lesson_simulations (
  lesson_id uuid REFERENCES lessons(id) ON DELETE CASCADE,
  simulation_id uuid REFERENCES simulations(id) ON DELETE CASCADE,
  order_index int DEFAULT 0,
  PRIMARY KEY (lesson_id, simulation_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_simulations_sim ON lesson_simulations(simulation_id);

ALTER TABLE simulations ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_simulations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read simulations" ON simulations FOR SELECT USING (true);
CREATE POLICY "Public read lesson_simulations" ON lesson_simulations FOR SELECT USING (true);
