import dotenv from 'dotenv';
dotenv.config();

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';
const ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxNTExMDQsImV4cCI6MjA5MDcyNzEwNH0.x-UTV2Ex0Q6CdZGOE044tN0fJR0-dt2qEzCM4ONahg0';

const SUPERVISOR_DATA = {
  email: 'sup_phy_official@moe.lms-yemen.com',
  password: 'Moe@Supervisor#2026',
  full_name: 'أ. د. عبد الرقيب محمد الشامي',
  employee_id: 'MOE-SUP-2026-PHY-01',
  role: 'supervisor' as const,
  specialization: 'phy',
  assigned_stage: 'secondary',
  governorate: 'أمانة العاصمة / صنعاء'
};

async function main() {
  console.log('🇾🇪 [MOE Yemen] Starting Supervisor Account Provisioning...');
  console.log(`Connecting to Supabase at: ${SUPABASE_URL}`);

  const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  // 1. Check if user already exists
  let userId: string;
  const { data: { users }, error: listError } = await adminClient.auth.admin.listUsers();
  
  if (listError) {
    console.error('Error listing users:', listError);
  }

  const existingUser = users?.find(u => u.email === SUPERVISOR_DATA.email);

  if (existingUser) {
    console.log(`Supervisor account already exists (ID: ${existingUser.id}). Updating password and metadata...`);
    userId = existingUser.id;
    const { error: updateError } = await adminClient.auth.admin.updateUserById(userId, {
      password: SUPERVISOR_DATA.password,
      email_confirm: true,
      user_metadata: {
        role: SUPERVISOR_DATA.role,
        full_name: SUPERVISOR_DATA.full_name,
        specialization: SUPERVISOR_DATA.specialization,
        assigned_stage: SUPERVISOR_DATA.assigned_stage,
        employee_id: SUPERVISOR_DATA.employee_id,
        governorate: SUPERVISOR_DATA.governorate
      }
    });

    if (updateError) {
      console.error('Failed to update supervisor user:', updateError);
      process.exit(1);
    }
    console.log('✓ Successfully updated Supabase Auth user credentials and metadata.');
  } else {
    console.log(`Creating new supervisor user in Supabase Auth: ${SUPERVISOR_DATA.email}`);
    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email: SUPERVISOR_DATA.email,
      password: SUPERVISOR_DATA.password,
      email_confirm: true,
      user_metadata: {
        role: SUPERVISOR_DATA.role,
        full_name: SUPERVISOR_DATA.full_name,
        specialization: SUPERVISOR_DATA.specialization,
        assigned_stage: SUPERVISOR_DATA.assigned_stage,
        employee_id: SUPERVISOR_DATA.employee_id,
        governorate: SUPERVISOR_DATA.governorate
      }
    });

    if (createError || !newUser?.user) {
      console.error('Failed to create supervisor user in Auth:', createError);
      process.exit(1);
    }

    userId = newUser.user.id;
    console.log(`✓ Successfully created Supabase Auth user (ID: ${userId}).`);
  }

  // 2. Upsert profile in public.profiles
  console.log('Syncing supervisor profile in public.profiles...');
  const { error: profileError } = await adminClient
    .from('profiles')
    .upsert({
      id: userId,
      full_name: SUPERVISOR_DATA.full_name,
      role: SUPERVISOR_DATA.role,
      city: 'فيزياء',
      address: SUPERVISOR_DATA.governorate
    }, { onConflict: 'id' });

  if (profileError) {
    console.warn('Note on profiles upsert (checking table structure):', profileError.message);
  } else {
    console.log('✓ Successfully synchronized supervisor profile in public.profiles.');
  }

  // 3. Test programmatic authentication using standard client
  console.log('Verifying credentials via standard signInWithPassword...');
  const client = createClient(SUPABASE_URL, ANON_KEY);
  const { data: signInData, error: signInError } = await client.auth.signInWithPassword({
    email: SUPERVISOR_DATA.email,
    password: SUPERVISOR_DATA.password
  });

  if (signInError) {
    console.error('SignIn verification failed:', signInError);
    process.exit(1);
  }

  console.log('===========================================================');
  console.log('🎉 [SUCCESS] Supervisor account is ACTIVE and ready to use!');
  console.log('===========================================================');
  console.log(`User ID:        ${signInData.user?.id}`);
  console.log(`Email:          ${SUPERVISOR_DATA.email}`);
  console.log(`Password:       ${SUPERVISOR_DATA.password}`);
  console.log(`Role:           ${signInData.user?.user_metadata?.role}`);
  console.log(`Specialization: ${signInData.user?.user_metadata?.specialization}`);
  console.log(`Assigned Stage: ${signInData.user?.user_metadata?.assigned_stage}`);
  console.log('===========================================================');
}

main().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
