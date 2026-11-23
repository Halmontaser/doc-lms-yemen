import fs from 'fs';

const u1l1Path = 'E:\\Books\\output\\7th\\islam7\\islamic7u1l1.json';
const u1l1 = JSON.parse(fs.readFileSync(u1l1Path, 'utf-8'));
console.log('Pages in islamic7u1l1.json:', u1l1.length);
for (const p of u1l1) {
  console.log(`Page ${p.page_number}:`);
  const texts = p.updated_layout?.map((item: any) => item.text).filter(Boolean);
  console.log(`  Layout items count: ${p.updated_layout?.length}, total text len: ${texts?.join('\n').length}`);
}

const withOcr = JSON.parse(fs.readFileSync('E:\\Books\\output\\7th\\islam7\\islam7_with_ocr.json', 'utf-8'));
const l0 = withOcr.units[0].lessons[0];
console.log('\nFrom islam7_with_ocr.json lesson 0:');
console.log('content length:', l0.content?.length);
console.log('content preview:\n', l0.content?.slice(0, 300));
