const fs = require('fs');
let content = fs.readFileSync('src/pages/AuthPage.tsx', 'utf8');

if (!content.includes('GranularConsentModal')) {
  // Add import
  content = content.replace(
    "import { CopyrightPolicyModal } from '../components/Legal/CopyrightPolicyModal';",
    "import { CopyrightPolicyModal } from '../components/Legal/CopyrightPolicyModal';\nimport { GranularConsentModal } from '../components/Privacy/GranularConsentModal';"
  );

  // Add state
  content = content.replace(
    "const [isCopyrightModalOpen, setIsCopyrightModalOpen] = useState(false);",
    "const [isCopyrightModalOpen, setIsCopyrightModalOpen] = useState(false);\n  const [isPdplModalOpen, setIsPdplModalOpen] = useState(false);"
  );

  // Add link under the checkbox
  const targetLabel = "{' '}وشروط الاستخدام وحماية بيانات الطلاب\n                  </span>";
  const newLabel = `{' '}وشروط الاستخدام وحماية بيانات الطلاب
                  </span>
                </label>
                <div className="mt-1.5 pr-6">
                  <button
                    type="button"
                    onClick={() => setIsPdplModalOpen(true)}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 underline font-medium flex items-center gap-1"
                  >
                    <span>تخصيص خيارات الخصوصية والموافقة (PDPL)</span>
                  </button>
                </div>
              </div>`;

  // We replace the block containing the checkbox
  content = content.replace(
    "{' '}وشروط الاستخدام وحماية بيانات الطلاب\r\n                  </span>\r\n                </label>\r\n              </div>",
    newLabel
  );

  // Add modal rendering at the bottom
  const targetModal = "<CopyrightPolicyModal";
  const newModal = `<GranularConsentModal
          isOpen={isPdplModalOpen}
          onClose={() => setIsPdplModalOpen(false)}
          onConsentAccepted={(consents) => {
            if (consents.essential) setAgreedToPolicy(true);
          }}
        />

        <CopyrightPolicyModal`;

  content = content.replace(targetModal, newModal);

  fs.writeFileSync('src/pages/AuthPage.tsx', content, 'utf8');
  console.log('Successfully updated AuthPage.tsx');
} else {
  console.log('Already updated');
}
