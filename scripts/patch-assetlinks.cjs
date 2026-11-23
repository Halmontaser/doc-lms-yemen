const fs = require('fs');
let content = fs.readFileSync('api/index.ts', 'utf8');

if (!content.includes('registerAssetLinksRoutes')) {
  content = content.replace(
    "import { registerYemenPrivacyAndConfigRoutes } from './_lib/yemen_privacy_router';",
    "import { registerYemenPrivacyAndConfigRoutes } from './_lib/yemen_privacy_router';\nimport { registerAssetLinksRoutes } from './_lib/assetlinks_router';"
  );

  content = content.replace(
    "registerYemenPrivacyAndConfigRoutes(app, getSupabaseAdmin, authenticateUser);",
    "registerYemenPrivacyAndConfigRoutes(app, getSupabaseAdmin, authenticateUser);\nregisterAssetLinksRoutes(app, getSupabaseAdmin);"
  );

  fs.writeFileSync('api/index.ts', content, 'utf8');
  console.log('Successfully added registerAssetLinksRoutes to api/index.ts');
} else {
  console.log('Already added');
}
