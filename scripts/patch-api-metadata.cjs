const fs = require('fs');

let code = fs.readFileSync('api/index.ts', 'utf8');

// For courses-full
code = code.replace(
  /let query = getSupabaseAdmin\(\)\.from\('courses'\)\.select\('\*'\);\s*if \(isUUID\) {\s*query = query\.or\(`slug\.eq\.\$\{slug\},id\.eq\.\$\{slug\}`\);\s*} else {\s*query = query\.eq\('slug', slug\);\s*}/g,
  `let query = getSupabaseAdmin().from('courses').select('*');
    if (isUUID) {
      query = query.or(\`slug.eq.\${slug},id.eq.\${slug}\`);
    } else {
      query = query.or(\`slug.eq.\${slug},metadata->>htmlfolder.eq.\${slug}\`);
    }`
);

// For course-v2 structure
code = code.replace(
  /let query = getSupabaseAdmin\(\)\.from\('courses'\)\.select\('id, title, subject, slug, is_global, img_url, metadata'\);\s*if \(isUUID\) query = query\.or\(`slug\.eq\.\$\{slug\},id\.eq\.\$\{slug\}`\);\s*else query = query\.eq\('slug', slug\);/g,
  `let query = getSupabaseAdmin().from('courses').select('id, title, subject, slug, is_global, img_url, metadata');
    if (isUUID) query = query.or(\`slug.eq.\${slug},id.eq.\${slug}\`);
    else query = query.or(\`slug.eq.\${slug},metadata->>htmlfolder.eq.\${slug}\`);`
);

fs.writeFileSync('api/index.ts', code);
console.log('done');
