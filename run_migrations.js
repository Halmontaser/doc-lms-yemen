import pg from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();
if (!process.env.SUPABASE_DB_PASSWORD) {
  const rootEnv = path.resolve(process.cwd(), '..', '..', '.env');
  if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
}

const { Client } = pg;

async function runMigrations() {
  const password = process.env.SUPABASE_DB_PASSWORD;
  if (!password) {
    console.error('No SUPABASE_DB_PASSWORD found in .env');
    return;
  }

  const candidates = [
    process.env.DATABASE_URL,
    process.env.SUPABASE_POOLER_URL,
    `postgresql://postgres:${encodeURIComponent(password)}@db.okpruwomwojoshrbdewg.supabase.co:5432/postgres`,
    `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(password)}@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres`,
    `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(password)}@aws-0-us-west-1.pooler.supabase.com:5432/postgres`,
  ].filter(Boolean);

  let client = null;
  for (const connStr of candidates) {
    const candidateClient = new Client({ connectionString: connStr });
    try {
      await candidateClient.connect();
      client = candidateClient;
      break;
    } catch (err) {
      try { await candidateClient.end(); } catch {}
    }
  }
  if (!client) {
    throw new Error('Could not connect to any Supabase direct or IPv4 pooler host.');
  }

  try {
    console.log('Connected to Supabase DB.');

    const migrationsDir = path.join(process.cwd(), 'supabase', 'migrations');
    
    // Only run the new migrations
    const filesToRun = [
      '20240402003000_notifications.sql',
      '20240402003001_progress_notifications.sql',
      '20240402005000_integrations_and_sync.sql',
      '20240402006000_quizzes_and_notes.sql',
      '20240402007000_adaptive_slide_engine.sql',
      '20240402009000_course_prerequisites.sql',
      '20240402010000_rename_tables.sql',
      '20240402011000_enhance_activities.sql',
      '20240402012000_security_hardening.sql',
      '20240402013000_notification_preferences.sql',
      '20240402014000_tenant_activation.sql',
      '20260429000001_add_simulator_activities.sql',
      '20260912060000_fix_english_subject_code.sql',
      '20261010000000_public_quiz_results_and_analytics.sql',
      '20261205000000_platform_features_controller.sql',
      '20261207000000_xapi_student_tracking_core.sql',
      '20261208000000_feature_ui_config_sync.sql',
      '20261215000000_ai_curriculum_chunks.sql',
      '20261216000000_ai_platform_trust_core.sql',
      '20261217000000_ai_user_sufficiency.sql',
      '20261223000000_ai_generated_cache.sql',
      '20261224000000_ai_service_credits.sql',
      '20261225000000_payments.sql'
    ];

    const onlyArg = process.argv.find((a) => a.startsWith('--only='));
    const onlyFilter = onlyArg ? onlyArg.slice('--only='.length).trim() : null;
    const selectedFiles = onlyFilter
      ? filesToRun.filter((f) => f === onlyFilter || f.includes(onlyFilter))
      : filesToRun;

    for (const file of selectedFiles) {
      console.log(`Running migration: ${file}`);
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      try {
        await client.query(sql);
        console.log(`Successfully ran migration: ${file}`);
      } catch (e) {
        if (e.message.includes('already exists')) {
          console.log(`Skipping already applied migration or overlapping statements in ${file}`);
        } else {
          console.error(`Error running ${file}:`, e.message);
          process.exitCode = 1;
        }
      }
    }

    // Refresh PostgREST schema cache
    console.log('Reloading schema cache...');
    await client.query("NOTIFY pgrst, 'reload schema';");
    console.log('Schema cache reload requested.');
  } catch (err) {
    console.error('Error running migrations:', err);
  } finally {
    await client.end();
  }
}

runMigrations();
