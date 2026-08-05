-- Migration: Create V2 Hierarchy (courses2, units2, lessons2) and update activities polymorphism
-- Keeps old tables (courses, sub_courses, modules, lessons) intact.

-- 1. Create courses2 table
CREATE TABLE IF NOT EXISTS courses2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  slug TEXT UNIQUE,
  img_url TEXT,
  grade TEXT,
  subject TEXT,
  part INTEGER DEFAULT 1,
  is_master BOOLEAN DEFAULT FALSE,
  is_global BOOLEAN DEFAULT TRUE,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'draft', 'inactive')),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create units2 table (replaces modules concept in V2 hierarchy)
CREATE TABLE IF NOT EXISTS units2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES courses2(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  unit_code TEXT,
  order_index INTEGER NOT NULL DEFAULT 0,
  icon TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create lessons2 table
CREATE TABLE IF NOT EXISTS lessons2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id UUID REFERENCES units2(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  lesson_code TEXT,
  order_index INTEGER NOT NULL DEFAULT 0,
  icon TEXT,
  lesson_html TEXT,
  start_page INTEGER,
  end_page INTEGER,
  htmlfolder TEXT,
  html_file_enabled BOOLEAN DEFAULT FALSE,
  html_view_enabled BOOLEAN DEFAULT FALSE,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Update activities table constraint to support V2 parent types (courses2, units2, lessons2)
ALTER TABLE activities DROP CONSTRAINT IF EXISTS activities_parent_type_check;
ALTER TABLE activities ADD CONSTRAINT activities_parent_type_check 
  CHECK (parent_type IN ('course','subcourse','unit','lesson','courses2','units2','lessons2'));

-- 5. Enable Row Level Security (RLS)
ALTER TABLE courses2 ENABLE ROW LEVEL SECURITY;
ALTER TABLE units2 ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons2 ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies
CREATE POLICY "courses2_public_read" ON courses2 FOR SELECT USING (true);
CREATE POLICY "courses2_admin_all" ON courses2 FOR ALL USING (
  EXISTS (
    SELECT 1 FROM memberships
    WHERE user_id = auth.uid()
    AND role IN ('super_admin', 'school_admin', 'teacher')
  )
);

CREATE POLICY "units2_public_read" ON units2 FOR SELECT USING (true);
CREATE POLICY "units2_admin_all" ON units2 FOR ALL USING (
  EXISTS (
    SELECT 1 FROM memberships
    WHERE user_id = auth.uid()
    AND role IN ('super_admin', 'school_admin', 'teacher')
  )
);

CREATE POLICY "lessons2_public_read" ON lessons2 FOR SELECT USING (true);
CREATE POLICY "lessons2_admin_all" ON lessons2 FOR ALL USING (
  EXISTS (
    SELECT 1 FROM memberships
    WHERE user_id = auth.uid()
    AND role IN ('super_admin', 'school_admin', 'teacher')
  )
);
