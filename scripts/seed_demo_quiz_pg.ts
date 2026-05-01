import { Client } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const url = new URL(process.env.VITE_SUPABASE_URL || '');
const projectRef = url.hostname.split('.')[0];
const connStr = `postgresql://postgres:${process.env.SUPABASE_DB_PASSWORD}@db.${projectRef}.supabase.co:5432/postgres`;

async function seed() {
  const client = new Client({ connectionString: connStr });
  try {
    await client.connect();
    console.log('Connected directly.');
    await client.query(`
      DO $$ 
      DECLARE
        v_tenant_id uuid;
        v_course_id uuid;
        v_module_id uuid;
        v_lesson_id uuid;
        v_quiz_id uuid;
      BEGIN
        -- Get or create default tenant
        SELECT id INTO v_tenant_id FROM tenants LIMIT 1;
        IF v_tenant_id IS NULL THEN
          INSERT INTO tenants (name, slug) VALUES ('Demo Tenant', 'demo-tenant-' || gen_random_uuid()) RETURNING id INTO v_tenant_id;
        END IF;

        -- Create course
        INSERT INTO courses (tenant_id, title, description, slug)
        VALUES (v_tenant_id, 'Demo Quiz Course', 'Course to demonstrate the new quiz types', 'demo-course-' || gen_random_uuid())
        RETURNING id INTO v_course_id;

        -- Create module
        INSERT INTO modules (course_id, title, order_index)
        VALUES (v_course_id, 'Demo Module', 0)
        RETURNING id INTO v_module_id;

        -- Create lesson
        INSERT INTO lessons (module_id, title, order_index)
        VALUES (v_module_id, 'Demo Lesson with Quiz', 0)
        RETURNING id INTO v_lesson_id;

        -- Create quiz
        INSERT INTO quizzes (tenant_id, lesson_id, quiz_title, description, passing_score)
        VALUES (v_tenant_id, v_lesson_id, 'Demo Comprehensive Quiz', 'Demo description', 70)
        RETURNING quiz_id INTO v_quiz_id;

        -- Insert questions
        INSERT INTO quiz_questions (quiz_id, question_text, question_type, options, correct_answer, explanation)
        VALUES 
          (v_quiz_id, 'What is 2 + 2?', 'multiple_choice', '["3", "4", "5", "6"]'::jsonb, '4', 'Basic math: two plus two equals four.'),
          (v_quiz_id, 'The sky is generally blue during a clear day.', 'true_false', '["True", "False"]'::jsonb, 'True', 'Rayleigh scattering makes the sky appear blue.'),
          (v_quiz_id, 'Match the countries to their capitals.', 'matching', '["France::Paris", "Japan::Tokyo", "Italy::Rome"]'::jsonb, 'matching', 'Review world capitals.'),
          (v_quiz_id, 'The chemical formula for water is [blank] and for carbon dioxide is [blank].', 'fill_in_the_blank', '["H2O", "CO2"]'::jsonb, 'fill_in_the_blank', 'H2O stands for water, CO2 stands for carbon dioxide.'),
          (v_quiz_id, 'The [blank] jumps over the lazy [blank].', 'drag_text', '["quick", "brown", "fox", "dog", "cat", "jumps"]'::jsonb, '["fox", "dog"]'::jsonb, 'The quick brown fox jumps over the lazy dog.'),
          (v_quiz_id, 'What is the largest planet in our solar system?', 'short_answer', '[]'::jsonb, 'Jupiter', 'Jupiter is the largest gas giant in the Solar System.'),
          (v_quiz_id, 'Explain the theory of relativity in simple terms.', 'long_answer', '[]'::jsonb, '', 'This is subjectively graded.');

      END $$;
    `);
    console.log('Successfully seeded database directly.');
  } catch (e2) {
    console.error('Also failed direct connection', e2);
  } finally {
    await client.end();
  }
}

seed();
