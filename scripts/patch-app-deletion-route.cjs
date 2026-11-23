const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

if (!content.includes('PublicAccountDeletionPage')) {
  // Add lazy import
  content = content.replace(
    "const PrivacyPolicyPage = lazy(() =>\n  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))\n);",
    "const PrivacyPolicyPage = lazy(() =>\n  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))\n);\nconst PublicAccountDeletionPage = lazy(() =>\n  import('./pages/PublicAccountDeletionPage').then((m) => ({ default: m.PublicAccountDeletionPage }))\n);"
  );

  // Add routes
  content = content.replace(
    '<Route path="/terms" element={<PrivacyPolicyPage defaultTab="account_deletion_security" />} />',
    '<Route path="/terms" element={<PrivacyPolicyPage defaultTab="account_deletion_security" />} />\n      <Route path="/delete-account" element={<PublicAccountDeletionPage />} />\n      <Route path="/data-deletion" element={<PublicAccountDeletionPage />} />'
  );

  fs.writeFileSync('src/App.tsx', content, 'utf8');
  console.log('Successfully added deletion routes to src/App.tsx');
} else {
  console.log('Already added');
}
