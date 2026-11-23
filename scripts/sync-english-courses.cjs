// Update English course titles ("English Grade Xth") + grade (7-12) in the `courses` table.
// Matches by existing title ENG..ENG. Dry-run with DRY_RUN=1.
const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';
const DRY_RUN = process.env.DRY_RUN === '1';

const GRADE_BY_CODE = {
  ENG: 7, ENG: 8, ENG: 9, ENG: 10, ENG: 11, ENG: 12,
};

function ordinal(n) {
  return n + 'th'; // 7..12 all use "th"
}

async function rest(method, path, body) {
  const res = await fetch(SUPABASE_URL + '/rest/v1' + path, {
    method,
    headers: {
      apikey: KEY,
      Authorization: 'Bearer ' + KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${method} ${path} -> ${res.status}: ${t.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

async function main() {
  const courses = await rest('GET', '/courses?select=id,slug,title,grade&slug=like.eng*&limit=50');
  console.log(`Found ${courses.length} English courses (eng*).\n`);

  for (const c of courses) {
    const code = (c.title || '').toUpperCase().trim();
    const grade = GRADE_BY_CODE[code];
    if (!grade) {
      console.log(`  SKIP slug=${c.slug} title=${c.title} (unrecognized)`);
      continue;
    }
    const newTitle = `English Grade ${ordinal(grade)}`;
    console.log(`  ${c.slug}: "${c.title}" (grade=${c.grade}) -> "${newTitle}" (grade=${grade})`);
    if (!DRY_RUN) {
      await rest('PATCH', `/courses?id=eq.${c.id}`, { title: newTitle, grade, subject: 'English' });
    }
  }
  console.log(DRY_RUN ? '\n[DRY RUN — no changes written]' : '\nDone.');
}

main().catch((e) => { console.error('❌', e.message); process.exit(1); });
