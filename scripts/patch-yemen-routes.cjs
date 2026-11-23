const fs = require('fs');
let content = fs.readFileSync('api/index.ts', 'utf8');

content = content.replace(
  "import { registerPdplRoutes } from './_lib/pdpl_router';",
  "import { registerYemenPrivacyAndConfigRoutes } from './_lib/yemen_privacy_router';"
);

content = content.replace(
  "registerPdplRoutes",
  "registerYemenPrivacyAndConfigRoutes"
);

content = content.replace(
  "registerPdplRoutes(app, getSupabaseAdmin, authenticateUser);",
  "registerYemenPrivacyAndConfigRoutes(app, getSupabaseAdmin, authenticateUser);"
);

fs.writeFileSync('api/index.ts', content, 'utf8');
console.log('Successfully updated api/index.ts to Yemen privacy and config routes');
