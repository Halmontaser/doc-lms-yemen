-- Migration: Add Activity Questions (Hierarchical, Multi-type)

CREATE TABLE IF NOT EXISTS activity_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid REFERENCES activities(id) ON DELETE CASCADE NOT NULL,
  parent_id uuid REFERENCES activity_questions(id) ON DELETE CASCADE,
  
  -- Supported types: mcp (multiple choice), tf (true/false), match (matching), 
  -- blank (fill in the blank), drag_text, short_answer, long_answer,
  -- passage (can be a parent type providing context without a direct answer)
  type text NOT NULL, 
  
  content text NOT NULL,
  
  -- Flexible JSON structure for options:
  -- mcp: [{id: 1, text: "A"}, {id: 2, text: "B"}]
  -- match: [{id: 1, left: "A", right: "B"}]
  options jsonb DEFAULT '[]'::jsonb, 
  
  -- The correct answer definition depending on type:
  -- mcp: [1]
  -- blank: { "1": "answer1", "2": "answer2" }
  -- tf: true/false
  correct_answer jsonb, 
  
  explanation text,
  
  question_number integer,
  difficulty integer DEFAULT 1,
  order_index integer DEFAULT 0,
  points integer DEFAULT 1,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index for parent_id and activity_id to optimize lookups
CREATE INDEX IF NOT EXISTS idx_activity_questions_activity_id ON activity_questions(activity_id);
CREATE INDEX IF NOT EXISTS idx_activity_questions_parent_id ON activity_questions(parent_id);

-- Apply RLS
ALTER TABLE activity_questions ENABLE ROW LEVEL SECURITY;

-- Select policy: Anyone can read questions (can be restricted further based on enrollment if needed)
CREATE POLICY "Public read activity_questions" ON activity_questions 
  FOR SELECT USING (true);

-- Insert/Update/Delete policy for admins/teachers
CREATE POLICY "Admins manage activity_questions" ON activity_questions 
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM memberships 
      WHERE user_id = auth.uid() 
      AND role IN ('super_admin', 'school_admin', 'teacher')
    )
  );

-- Trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_activity_questions_modtime()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_activity_questions_modtime
    BEFORE UPDATE ON activity_questions
    FOR EACH ROW
    EXECUTE PROCEDURE update_activity_questions_modtime();
