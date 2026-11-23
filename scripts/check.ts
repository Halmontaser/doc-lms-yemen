import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');

async function run() {
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  if (error) {
    console.error('Error:', error);
    return;
  }
  console.log(`=== Total auth users: ${users.length} ===`);
  users.forEach(u => {
    console.log(`User: ${u.email || u.id} | Role in Meta: ${u.user_metadata?.role} | Created: ${u.created_at}`);
  });

  const { data: profiles } = await supabase.from('profiles').select('id, full_name, username, role');
  console.log('=== Profiles count:', profiles?.length, '===');
  profiles?.forEach(p => {
    if (p.role === 'parent' || p.role === 'super_admin') {
      console.log(`Profile: ${p.username || p.full_name} | Role: ${p.role}`);
    }
  });

  await supabase.auth.admin.updateUserById('0e4b8278-c3f2-4290-ae69-0b7a0abf351e', { user_metadata: { role: 'super_admin' } });
  console.log('Restored halmontaser1 to super_admin');
}

run();
