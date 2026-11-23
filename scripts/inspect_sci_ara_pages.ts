import fs from 'fs';

const sciFile = 'E:\\Books\\output\\7th\\science_part1_7th\\sci7u1l1.json';
if (fs.existsSync(sciFile)) {
  const sci = JSON.parse(fs.readFileSync(sciFile, 'utf-8'));
  console.log('Pages in sci7u1l1.json:', sci.length);
  for (const p of sci) {
    console.log(`Page ${p.page_number}: layout items: ${p.updated_layout?.length}`);
  }
}

const araFile = 'E:\\Books\\output\\7th\\Arabic_part1_7th_\\ara7u1l1.json';
if (fs.existsSync(araFile)) {
  const ara = JSON.parse(fs.readFileSync(araFile, 'utf-8'));
  console.log('Pages in ara7u1l1.json:', ara.length);
  for (const p of ara) {
    console.log(`Page ${p.page_number}: layout items: ${p.updated_layout?.length}`);
  }
}
