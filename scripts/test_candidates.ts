async function testCandidates() {
  const s = 'sci8p1';
  const u = 'u1';
  const l = 'l1';
  const candidates = [
    `http://localhost:3000/classrooms/class_${s}_${u}${l}.json`,
    `https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/classrooms/bio10p1/u1/l1/KbOpmXdyXa/classdata.json`,
  ];
  for (const c of candidates) {
    try {
      const res = await fetch(c);
      console.log(`[${res.status}] ${c}`);
    } catch (e: any) {
      console.log(`Err: ${e.message} for ${c}`);
    }
  }
}

testCandidates();
