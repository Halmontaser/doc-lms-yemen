import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';

interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  token_uri: string;
}

const STORE_LISTINGS: Record<string, { title: string; shortDescription: string; fullDescription: string }> = {
  ar: {
    title: 'LMS Yemen منصة اليمن التعليمية',
    shortDescription: 'منصة تعليمية إلكترونية للطلاب والمعلمين لمتابعة الدروس والاختبارات التفاعلية.',
    fullDescription: `منصة LMS Yemen هي تطبيق تعليمي يتيح للطلاب والمعلمين في اليمن الوصول إلى المحتوى الدراسي والأنشطة الرقمية.

الميزات والوظائف المتاحة في التطبيق:
• استعراض الفصول والوحدات الدراسية والدروس التعليمية بشكل منظم وسلس.
• إجراء التمارين والاختبارات التفاعلية مع معرفة النتيجة فور الانتهاء.
• مكتبة المعامل العلمية التفاعلية ثلاثية الأبعاد لمواد العلوم والفيزياء والكيمياء والأحياء.
• لوحة تحكم مخصصة لمتابعة تقدم الطالب الدراسي وسجل الأنشطة والدروس المكتملة.
• أدوات مخصصة للمعلم لإدارة الحصص وتقييم أداء الطلاب ومتابعة نتائجهم.
• إمكانية تصفح المواد الدراسية الأساسية المحفوظة محلياً بسرعة ودون الحاجة لاتصال مستمر بالإنترنت.

تطبيق خفيف وسريع، متوافق مع كافة أجهزة الأندرويد ومصمم لدعم الطلاب في مسيرتهم التعليمية.`
  },
  'en-US': {
    title: 'LMS Yemen Educational Platform',
    shortDescription: 'E-learning platform for Yemeni students and teachers with interactive lessons.',
    fullDescription: `LMS Yemen is an educational mobile application designed for students and teachers to access digital lessons and study activities.

Key Features & Functionality:
• Interactive course curriculum browsing structured by grade and subject.
• Self-paced quizzes and interactive exercises with immediate scoring.
• 3D interactive science laboratory simulations (Physics, Chemistry, Biology).
• Student progress tracking with personalized study activity records.
• Teacher dashboard tools to review student achievements and assignments.
• Lightweight offline viewing for saved study units and textbooks.

Optimized for fast performance and low data consumption across all Android devices.`
  }
};

function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(key: ServiceAccountKey): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claimSet = {
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: key.token_uri,
    exp: now + 3600,
    iat: now,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedClaim = base64UrlEncode(JSON.stringify(claimSet));
  const signatureInput = `${encodedHeader}.${encodedClaim}`;

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signatureInput);
  signer.end();
  const signature = signer.sign(key.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const jwt = `${signatureInput}.${signature}`;
  const postData = `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`;

  return new Promise((resolve, reject) => {
    const req = https.request(
      key.token_uri,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData),
        },
      },
      res => {
        let body = '';
        res.on('data', chunk => (body += chunk));
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            const data = JSON.parse(body);
            resolve(data.access_token);
          } else {
            reject(new Error(`Failed to obtain Google OAuth2 token: ${body}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function makeApiRequest(url: string, method: string, token: string, body?: any): Promise<{ statusCode: number; body: any }> {
  return new Promise((resolve, reject) => {
    const data = body ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const req = https.request(
      url,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : { 'Content-Length': 0 }),
        },
      },
      res => {
        let resBody = '';
        res.on('data', chunk => (resBody += chunk));
        res.on('end', () => {
          try {
            resolve({ statusCode: res.statusCode || 0, body: resBody ? JSON.parse(resBody) : {} });
          } catch {
            resolve({ statusCode: res.statusCode || 0, body: resBody });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function main() {
  const keyPath = path.resolve('lms-yemen-expo/secrets/google-play-api-key.json');
  if (!fs.existsSync(keyPath)) {
    console.error(`❌ Key not found at: ${keyPath}`);
    process.exit(1);
  }

  const key: ServiceAccountKey = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  console.log(`🔑 Service Account: ${key.client_email}`);

  console.log('🔄 Authenticating with Google OAuth2...');
  const token = await getAccessToken(key);
  console.log('✅ Authenticated successfully.');

  const pkg = 'com.lmsyemen.expo';

  console.log(`🔄 Creating new Google Play Edit session for ${pkg}...`);
  const createEditRes = await makeApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits`,
    'POST',
    token
  );

  if (createEditRes.statusCode !== 200) {
    console.error('❌ Failed to create edit session:', createEditRes.body);
    process.exit(1);
  }

  const editId = createEditRes.body.id;
  console.log(`✅ Edit session created: ${editId}`);

  // Update listings for each language
  for (const [lang, listing] of Object.entries(STORE_LISTINGS)) {
    console.log(`🔄 Updating store listing for [${lang}]...`);
    const updateRes = await makeApiRequest(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/listings/${lang}`,
      'PUT',
      token,
      listing
    );

    if (updateRes.statusCode === 200) {
      console.log(`  ✔ [${lang}] Listing updated successfully.`);
    } else {
      console.error(`  ❌ [${lang}] Failed to update listing:`, updateRes.body);
    }
  }

  console.log('🔄 Attempting to commit Edit session to Google Play...');
  const commitRes = await makeApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}:commit`,
    'POST',
    token
  );

  console.log(`\nCommit HTTP Status: ${commitRes.statusCode}`);
  if (commitRes.statusCode === 200) {
    console.log('🎉 [SUCCESS] All store listings updated and COMMITTED to Google Play Store!');
  } else {
    console.log('ℹ️ Commit Response:');
    console.log(JSON.stringify(commitRes.body, null, 2));
    if (commitRes.body?.error?.message?.includes('advertising ID')) {
      console.log('\n⚠️ Notice: Google Play is still waiting for the Advertising ID declaration in Play Console UI.');
      console.log('   Go to: https://play.google.com/console/ -> App content -> Advertising ID -> Choose No -> Save.');
    }
  }
}

main().catch(err => {
  console.error('Fatal script error:', err);
  process.exit(1);
});
