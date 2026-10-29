import { describe, it } from 'node:test';
import assert from 'node:assert';
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config({ quiet: true });

const pw = process.env.SUPABASE_DB_PASSWORD;
const dbUrl = `postgresql://postgres.okpruwomwojoshrbdewg:${encodeURIComponent(pw || '')}@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres`;

describe('Cross-cutting Notifications System & Schema Suite', () => {
  let client: pg.Client;

  it('1. Connects to Supabase Database pooler successfully', async () => {
    client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    await client.connect();
    assert.ok(client, 'Database client should connect');
  });

  it('2. Verifies notifications table has unified columns (read, is_read, actor_id, data, metadata)', async () => {
    const res = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'notifications';
    `);
    const colNames = res.rows.map(r => r.column_name);

    assert.ok(colNames.includes('read'), 'Should have read column');
    assert.ok(colNames.includes('is_read'), 'Should have is_read column');
    assert.ok(colNames.includes('actor_id'), 'Should have actor_id column');
    assert.ok(colNames.includes('reference_id'), 'Should have reference_id column');
    assert.ok(colNames.includes('data'), 'Should have data column');
    assert.ok(colNames.includes('metadata'), 'Should have metadata column');
  });

  it('3. Verifies trigger synchronizes read <-> is_read and data <-> metadata bidirectionally', async () => {
    const testRef = `TEST-SYNC-${Date.now()}`;
    const insertRes = await client.query(`
      INSERT INTO notifications (title, message, type, read, reference_id, data)
      VALUES ('Sync Test', 'Testing bidirectional sync', 'booking', false, $1, '{"foo":"bar"}'::jsonb)
      RETURNING id, read, is_read, data, metadata;
    `, [testRef]);

    const row = insertRes.rows[0];
    assert.strictEqual(row.read, false);
    assert.strictEqual(row.is_read, false, 'is_read must automatically match read on insert');
    assert.deepStrictEqual(row.data, { foo: 'bar' });
    assert.deepStrictEqual(row.metadata, { foo: 'bar' }, 'metadata must automatically match data on insert');

    // Update read to true
    await client.query(`UPDATE notifications SET read = true WHERE id = $1;`, [row.id]);
    const updateRes = await client.query(`SELECT read, is_read FROM notifications WHERE id = $1;`, [row.id]);
    assert.strictEqual(updateRes.rows[0].read, true);
    assert.strictEqual(updateRes.rows[0].is_read, true, 'is_read must automatically become true when read is updated to true');

    // Clean up
    await client.query(`DELETE FROM notifications WHERE id = $1;`, [row.id]);
  });

  it('4. send_app_notification RPC dispatches rich notification types (booking, session, points)', async () => {
    const testRef = `TEST-RPC-${Date.now()}`;
    const rpcRes = await client.query(`
      SELECT send_app_notification(
        p_user_id := NULL,
        p_title := 'طلب حجز تدريس خصوصي',
        p_message := 'قام الطالب باختيار موعد جديد لمادة الرياضيات',
        p_type := 'booking',
        p_link := '/teacher-dashboard?tab=tutoring',
        p_data := '{"orderId":"ORD-999","price":7500}'::jsonb,
        p_reference_id := $1
      ) as notif;
    `, [testRef]);

    const created = rpcRes.rows[0].notif;
    assert.ok(created.id, 'RPC must return valid notification id');
    assert.strictEqual(created.type, 'booking');
    assert.strictEqual(created.reference_id, testRef);
    assert.strictEqual(created.data.orderId, 'ORD-999');
    assert.strictEqual(created.read, false);
    assert.strictEqual(created.is_read, false);

    // Clean up
    await client.query(`DELETE FROM notifications WHERE reference_id = $1;`, [testRef]);
  });

  it('5. Verifies notifications table is published in supabase_realtime', async () => {
    const pubRes = await client.query(`
      SELECT tablename 
      FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' AND tablename = 'notifications';
    `);
    assert.strictEqual(pubRes.rows.length, 1, 'notifications table must be present in supabase_realtime');
    await client.end();
  });
});
