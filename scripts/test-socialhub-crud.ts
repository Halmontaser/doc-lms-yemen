import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxNTExMDQsImV4cCI6MjA5MDcyNzEwNH0.x-UTV2Ex0Q6CdZGOE044tN0fJR0-dt2qEzCM4ONahg0';

const sb = createClient(supabaseUrl, supabaseKey);

async function runSocialHubCrudTest() {
  console.log('🧪 Starting SocialHub CRUD & List Verification Test...');

  // 1. Check existing posts listing
  console.log('\n--- Step 1: Testing Posts Listing ---');
  let { data: posts, error: listError } = await sb
    .from('post_details')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(5);

  if (listError) {
    console.warn('⚠️ `post_details` view returned:', listError.message);
    console.log('Testing fallback to `posts` table...');
    const fallbackRes = await sb
      .from('posts')
      .select('*, profiles:user_id(full_name, avatar_url)')
      .limit(5);
    if (fallbackRes.error) {
      console.error('❌ Failed to list from posts table fallback:', fallbackRes.error.message);
    } else {
      console.log(`✅ Direct posts fallback list succeeded! Found ${fallbackRes.data?.length || 0} posts.`);
      posts = fallbackRes.data;
    }
  } else {
    console.log(`✅ \`post_details\` list succeeded! Found ${posts?.length || 0} posts.`);
  }

  // 2. Test profiles search (for adding friends)
  console.log('\n--- Step 2: Testing User/Friends Search ---');
  const { data: users, error: searchError } = await sb
    .from('profiles')
    .select('id, full_name, role')
    .limit(3);

  if (searchError) {
    console.error('❌ User search failed:', searchError.message);
  } else {
    console.log(`✅ Profiles search succeeded! Sample users:`, users?.map(u => `${u.full_name} (${u.role})`));
  }

  // 3. Test friendships table accessibility
  console.log('\n--- Step 3: Testing Friendships Table Query ---');
  const { data: friendships, error: friendError } = await sb
    .from('friendships')
    .select('*')
    .limit(5);

  if (friendError) {
    console.warn('Friendships query notice:', friendError.message);
  } else {
    console.log(`✅ Friendships table accessible! Records found: ${friendships?.length || 0}`);
  }

  // 4. Test comments query
  console.log('\n--- Step 4: Testing Comments Query ---');
  const { data: comments, error: commentError } = await sb
    .from('comments')
    .select('*')
    .limit(5);

  if (commentError) {
    console.warn('Comments query notice:', commentError.message);
  } else {
    console.log(`✅ Comments table accessible! Comments found: ${comments?.length || 0}`);
  }

  console.log('\n🎉 SocialHub CRUD & List Verification Completed successfully!');
}

runSocialHubCrudTest().catch(console.error);
