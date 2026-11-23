const fs = require('fs');
let content = fs.readFileSync('src/components/Settings.tsx', 'utf8');

if (!content.includes('PrivacySettingsTab')) {
  // 1. Add import
  content = content.replace(
    "import { subjectCategories } from '../lib/subjectIcons';",
    "import { subjectCategories } from '../lib/subjectIcons';\nimport { ShieldCheck } from 'lucide-react';\nimport { PrivacySettingsTab } from './Privacy/PrivacySettingsTab';"
  );

  // 2. Add 'privacy' to validTabs
  content = content.replace(
    "const validTabs = ['profile', 'academic', 'learning', 'notifications', 'security', 'progress', 'communication', 'subscriptions'] as const;",
    "const validTabs = ['profile', 'academic', 'learning', 'notifications', 'security', 'privacy', 'progress', 'communication', 'subscriptions'] as const;"
  );

  // 3. Add privacy tab to defaultTabs, parentTabs, teacherTabs (replace all occurrences of security tab item)
  content = content.replaceAll(
    "{ id: 'security', label: 'الأمان وكلمة المرور', icon: Lock }",
    "{ id: 'security', label: 'الأمان وكلمة المرور', icon: Lock },\n    { id: 'privacy', label: 'الخصوصية والصلاحيات (PDPL)', icon: ShieldCheck }"
  );

  // 4. Add tab renderer
  const targetTabRender = "{/* TAB 5: PASSWORD & SECURITY */}";
  const newTabRender = `{/* TAB: PRIVACY & PERMISSIONS (PDPL) */}
          {activeTab === 'privacy' && (
            <motion.div
              key="privacy"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6"
            >
              <PrivacySettingsTab />
            </motion.div>
          )}

          {/* TAB 5: PASSWORD & SECURITY */}`;

  content = content.replace(targetTabRender, newTabRender);

  fs.writeFileSync('src/components/Settings.tsx', content, 'utf8');
  console.log('Successfully updated Settings.tsx');
} else {
  console.log('Already updated');
}
