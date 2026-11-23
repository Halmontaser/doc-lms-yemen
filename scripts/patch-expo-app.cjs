const fs = require('fs');
let content = fs.readFileSync('lms-yemen-expo/App.tsx', 'utf8');

if (!content.includes('handleWebMessage')) {
  const targetHandler = '  const handleRetry = () => {';
  const newHandler = `  const handleWebMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'PDPL_CONSENT_CHANGE') {
        console.log('[Native PDPL Bridge] Consent updated:', data.payload);
      }
    } catch (e) {}
  };

  const handleRetry = () => {`;

  content = content.replace(targetHandler, newHandler);
  content = content.replace(
    'applicationNameForUserAgent="LMSYemenApp/1.0"',
    'applicationNameForUserAgent="LMSYemenApp/1.0"\n          onMessage={handleWebMessage}'
  );

  fs.writeFileSync('lms-yemen-expo/App.tsx', content, 'utf8');
  console.log('Successfully updated App.tsx in lms-yemen-expo');
} else {
  console.log('Already updated App.tsx');
}
