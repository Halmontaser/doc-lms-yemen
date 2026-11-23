const fs = require('fs');

let code = fs.readFileSync('api/index.ts', 'utf8');

code = code.replace(
  /const isUUID = \/\^\[0-9a-f\]\{8\}.*\.test\(slug\);/g,
  `const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
    
    let dbSlug = slug;
    if (slug.startsWith('hist')) dbSlug = slug.replace('hist', 'hst');
    else if (slug.startsWith('nahw')) dbSlug = slug.replace('nahw', 'nhw');
    else if (slug.startsWith('ara')) dbSlug = slug.replace('ara', 'ar');`
);

code = code.replace(/query\.eq\('slug', slug\);/g, `query.in('slug', [slug, dbSlug]);`);
code = code.replace(/scQuery\.eq\('slug', slug\);/g, `scQuery.in('slug', [slug, dbSlug]);`);

fs.writeFileSync('api/index.ts', code);
console.log('done');
