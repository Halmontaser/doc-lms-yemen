import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261207000000_xapi_student_tracking_core.sql'
);

describe('Migration Contract: 20261207000000_xapi_student_tracking_core.sql', () => {
  it('1. Migration SQL file exists and is non-empty', () => {
    assert.ok(fs.existsSync(MIGRATION_PATH), 'Migration SQL file must exist');
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    assert.ok(sql.length > 500, 'Migration SQL must contain complete DDL');
  });

  it('2. Extends platform_features category constraint with analytics and seeds student-tracking as core', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    assert.match(sql, /'analytics'/);
    assert.match(sql, /INSERT INTO public\.platform_features/i);
    assert.match(sql, /'student-tracking'/);
    assert.match(sql, /is_core[\s\S]*true/i);
  });

  it('3. Enhances xapi_statements with offline/online tracking, CourseViewer2 source, IRIs, and expanded verbs', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    for (const col of [
      'client_statement_id',
      'session_id',
      'verb_iri',
      'object_iri',
      'connectivity_mode',
      'asset_source',
      'course_slug',
      'unit_code',
      'lesson_code',
      'occurred_at',
      'synced_at',
      'queued_offline',
      'context_extensions',
    ]) {
      assert.ok(sql.includes(col), `xapi_statements must include ${col}`);
    }
    for (const verb of [
      "'start'",
      "'end'",
      "'score'",
      "'store'",
      "'initialized'",
      "'experienced'",
      "'interacted'",
      "'progressed'",
      "'suspended'",
      "'resumed'",
      "'completed'",
      "'passed'",
      "'failed'",
      "'scored'",
      "'synced'",
    ]) {
      assert.ok(sql.includes(verb), `xapi_statements verb check must support ${verb}`);
    }
  });

  it('4. Creates student_study_sessions and student_courseviewer_assets tables with idempotency keys', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.student_study_sessions/i);
    assert.match(sql, /client_session_id\s+TEXT\s+UNIQUE\s+NOT NULL/i);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.student_courseviewer_assets/i);
    assert.match(sql, /UNIQUE\s*\(\s*user_id,\s*course_slug,\s*unit_code,\s*lesson_code,\s*classroom_id\s*\)/i);
  });

  it('5. Upgrades xapi_* RPCs with p_user_id support and adds parent RLS + Realtime + notification trigger', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.xapi_start/i);
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.xapi_end/i);
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.xapi_score/i);
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.xapi_store/i);
    assert.match(sql, /p_user_id\s+UUID\s+DEFAULT\s+NULL/i);
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.is_parent_of_student/i);
    assert.match(sql, /Parents can view child xapi_statements/i);
    assert.match(sql, /Parents can view child study sessions/i);
    assert.match(sql, /Parents can view child courseviewer assets/i);
    assert.match(sql, /supabase_realtime[\s\S]*student_study_sessions/i);
    assert.match(sql, /on_student_session_sync_notify_parents/i);
  });
});
