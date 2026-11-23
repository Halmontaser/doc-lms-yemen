import fs from 'fs';
import path from 'path';

const p = path.resolve('metadata_subcourse.json');
if (fs.existsSync(p)) {
  const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
  console.log('metadata_subcourse.json total courses:', Object.keys(data).length);
  const keys = Object.keys(data);
  console.log('Keys matching 7:', keys.filter(k => k.includes('7')));
  console.log('Keys matching islm/islam:', keys.filter(k => k.includes('isl')));
  console.log('Keys matching ara/ar:', keys.filter(k => k.includes('ar')));
  console.log('Keys matching sci:', keys.filter(k => k.includes('sci')));
} else {
  console.log('metadata_subcourse.json not found');
}
