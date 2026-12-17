import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';
import { deleteListingImages, uploadListingImage } from './lib/googlePlayClient';

interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  token_uri: string;
}

const STORE_LISTINGS: Record<string, { title: string; shortDescription: string; fullDescription: string; video?: string }> = {
  ar: {
    title: 'المدرسة الرقمية الذكية',
    shortDescription: 'تطبيق تعليمي مستقل لمناهج اليمن والمعامل والاختبارات التفاعلية دون إنترنت.',
    video: 'https://www.youtube.com/watch?v=-J3NUxvFmq0',
    fullDescription: `⚠️ إخلاء مسؤولية مهم (تطبيق غير حكومي):
تطبيق «المدرسة الرقمية الذكية» منصة تعليمية تقنية مستقلة ومطورة بشكل خاص لخدمة الطلاب والمعلمين وأولياء الأمور، ولا يمثل وزارة التربية والتعليم أو أي جهة حكومية في الجمهورية اليمنية، ولا يقدم أو يسهّل خدمات حكومية رسمية.

📚 مصادر المواد الدراسية والمناهج التعليمية:
تستند المواد والموضوعات الدراسية المعروضة في التطبيق إلى المصادر التعليمية المتاحة من وزارة التربية والتعليم في الجمهورية اليمنية:
• بوابة الإدارة العامة للتعليم الإلكتروني (متاحة من داخل نطاقات الإنترنت في اليمن فقط): https://e-learning-moe.edu.ye/
• البوابة العامة لوزارة التربية والتعليم اليمنية (متاحة عالمياً): https://moe-ye.net
• بوابة نظام المعلومات والخدمات التربوية بالوزارة: https://moe-ye.org

---

منصة «المدرسة الرقمية الذكية» هي تطبيق تعليمي تفاعلي يساعد طلاب ومعلمي وأولياء أمور الجمهورية اليمنية على مذاكرة المناهج الدراسية بأحدث التقنيات الرقمية وخفة الحجم، مع أولوية قصوى للعمل في البيئات ذات الاتصال المتقطع أو المنعدم بالإنترنت.

🎬 جولة مرئية داخل التطبيق (أوضح من الصور):
• فيديو تعريفي للطالب: https://www.youtube.com/shorts/-J3NUxvFmq0
• فيديو تعريفي للمعلم: https://www.youtube.com/shorts/Goe7SBu4Lvc

🌟 أبرز الميزات التعليمية المتاحة في التطبيق:

1. 📚 تصفح ومذاكرة المناهج الدراسية دون إنترنت (Offline Mode):
• تنزيل الفصول والوحدات والدروس الدراسية وحفظها محلياً على الجهاز.
• تصفح الدروس والأنشطة والرسوم التوضيحية في وضع الطيران دون الحاجة لاتصال دائم.

2. 📝 بنوك الأسئلة والتدريبات الامتحانية:
• آلاف الأسئلة التدريبية المتوافقة مع موضوعات المنهج للصفوف الأساسية والثانوية.
• نمط "التدريب الحر" مع تغذية راجعة وشروحات فورية، ونمط "الاختبار المحاكي" الزمني لتقييم الجاهزية.
• تصحيح إلكتروني فوري وحساب الدرجات وتحليل نقاط القوة.

3. 🔬 مكتبة المعامل والمحاكيات العلمية (PhET Labs):
• بيئة محاكاة تفاعلية لمواد العلوم والفيزياء والكيمياء والأحياء لإجراء التجارب الافتراضية بلمسة واحدة.

4. 🔄 المزامنة التلقائية (Offline-First Sync):
• حفظ التقدم والإجابات محلياً عند انقطاع الشبكة ومزامنتها تلقائياً عند توفر الاتصال.

5. 👨‍🏫 أدوات المعلم ومتابعة ولي الأمر:
• إنشاء الخطط الدرسية والاختبارات القصيرة وإدارة الفصول ومتابعة مستوى الطلاب والأبناء.

6. ⚡ خفيف ومُحسّن لشبكات 3G والأجهزة الاقتصادية.

🔒 الخصوصية وأمان البيانات:
التطبيق خالٍ تماماً من الإعلانات التجارية، ويتم تشفير كافة البيانات عبر HTTPS/TLS.
سياسة الخصوصية: https://lms-yemen.com/privacy-policy

للتواصل والدعم الفني:
البريد الإلكتروني: support@lms-yemen.com
دليل الاستخدام: https://docs.lms-yemen.com
موقع المطور: https://lms-yemen.com

إخلاء مسؤولية مجدد: هذا التطبيق مستقل تماماً ولا يتبع أي وزارة أو هيئة حكومية.`
  },
  'en-US': {
    title: 'Smart Digital School',
    shortDescription: 'Independent study app for curriculum lessons, science labs & offline quizzes.',
    video: 'https://www.youtube.com/watch?v=-J3NUxvFmq0',
    fullDescription: `⚠️ IMPORTANT DISCLAIMER (NON-GOVERNMENT APP):
"Smart Digital School" is a privately developed, independent educational technology application. It is NOT affiliated with or endorsed by, and does NOT represent the Ministry of Education or any government entity in the Republic of Yemen, and does not provide or facilitate official government services.

📚 Sources of Educational Material & Curriculum Information:
Textbook topics and study material referenced in this app come from public Ministry of Education portals in Yemen:
• E-Learning Curriculum Portal (accessible from Yemen IP addresses only): https://e-learning-moe.edu.ye/
• Ministry of Education Portal (globally accessible): https://moe-ye.net
• Ministry Educational Information System: https://moe-ye.org

---

Smart Digital School helps students, teachers, and parents study curriculum lessons, interactive science simulations, and practice quizzes with an offline-first architecture designed for low-bandwidth and intermittent connections.

🎬 App Video Walkthroughs:
• Student Overview Video: https://www.youtube.com/shorts/-J3NUxvFmq0
• Teacher Overview Video: https://www.youtube.com/shorts/Goe7SBu4Lvc

🌟 Key Educational Features:

1. 📚 Offline Curriculum Study (Offline Mode):
• Download chapters, lessons, and multimedia study units for full offline access in Airplane Mode.

2. 📝 Interactive Question Banks & Exam Simulations:
• Practice questions aligned with primary through secondary school curriculum topics.
• "Practice Mode" with instant explanations and "Timed Mock Exam Mode" with automated scoring and diagnostics.

3. 🔬 Interactive Science Labs (PhET Simulations):
• Touch-friendly virtual Physics, Chemistry, Biology, and Science simulations.

4. 🔄 Offline-First Background Sync:
• Complete lessons and exercises without internet connectivity and automatically synchronize progress once back online.

5. 👨‍🏫 Teacher Studio & Parent Progress View:
• Tools for educators to organize lesson plans, quizzes, and classes, and for parents to monitor student progress.

6. ⚡ Lightweight & Optimized for 3G Networks and budget Android devices.

🔒 Privacy & Data Safety:
100% ad-free educational environment using HTTPS/TLS encryption.
Privacy Policy: https://lms-yemen.com/privacy-policy

Developer Support & Guides:
Email: support@lms-yemen.com
User Guide: https://docs.lms-yemen.com
Developer Website: https://lms-yemen.com

Disclaimer Reminder: This app is independently operated and does not represent any government institution.`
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
  console.log('🔍 Validating Store Listing character counts...');
  for (const [lang, listing] of Object.entries(STORE_LISTINGS)) {
    console.log(`  [${lang}] Title: ${listing.title.length}/30 chars | Short: ${listing.shortDescription.length}/80 chars | Full: ${listing.fullDescription.length}/4000 chars`);
    if (listing.title.length > 30) throw new Error(`[${lang}] title exceeds 30 chars limit: ${listing.title.length}`);
    if (listing.shortDescription.length > 80) throw new Error(`[${lang}] shortDescription exceeds 80 chars limit: ${listing.shortDescription.length}`);
    if (listing.fullDescription.length > 4000) throw new Error(`[${lang}] fullDescription exceeds 4000 chars limit: ${listing.fullDescription.length}`);
  }
  console.log('✅ All character counts strictly within Google Play limits.');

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

  // Ensure Play Console app details use https://lms-yemen.com
  console.log('🔄 Updating Play Console app details (https://lms-yemen.com)...');
  const detailsRes = await makeApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/details`,
    'PUT',
    token,
    {
      defaultLanguage: 'ar',
      contactWebsite: 'https://lms-yemen.com',
      contactEmail: 'support@lms-yemen.com',
    }
  );
  if (detailsRes.statusCode === 200) {
    console.log('  ✔ App details (https://lms-yemen.com) updated successfully.');
  } else {
    console.error('  ❌ Failed to update app details:', detailsRes.body);
  }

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

  // Sync regenerated Store Graphics (32-bit RGBA 512x512 icon, clean 1024x500 featureGraphic without "الرسمية", 6 distinct phone screenshots)
  const shouldSyncGraphics = process.argv.includes('--with-graphics') || process.argv.includes('--sync-graphics');
  if (shouldSyncGraphics) {
    const assetsDir = path.resolve('google-play-assets');
    const iconFile = path.join(assetsDir, 'google-play-icon-512x512.png');
    const featureFile = path.join(assetsDir, 'google-play-feature-graphic-1024x500.png');
    const screenshotFiles = [
      'screenshot-1-home-courses.png',
      'screenshot-2-interactive-lesson.png',
      'screenshot-3-exam-studio.png',
      'screenshot-4-science-labs.png',
      'screenshot-5-teacher-studio.png',
      'screenshot-6-offline-parent.png',
    ]
      .map(name => path.join(assetsDir, name))
      .filter(file => fs.existsSync(file));

    for (const lang of Object.keys(STORE_LISTINGS)) {
      console.log(`🖼️ Updating Play Store graphics for [${lang}]...`);
      if (fs.existsSync(iconFile)) {
        await deleteListingImages(pkg, editId, lang, 'icon', token);
        await uploadListingImage(pkg, editId, lang, 'icon', iconFile, token);
        console.log(`  ✔ [${lang}] Uploaded clean 512x512 RGBA icon.`);
      }
      if (fs.existsSync(featureFile)) {
        await deleteListingImages(pkg, editId, lang, 'featureGraphic', token);
        await uploadListingImage(pkg, editId, lang, 'featureGraphic', featureFile, token);
        console.log(`  ✔ [${lang}] Uploaded clean 1024x500 featureGraphic.`);
      }
      if (screenshotFiles.length >= 2) {
        await deleteListingImages(pkg, editId, lang, 'phoneScreenshots', token);
        for (const shot of screenshotFiles) {
          await uploadListingImage(pkg, editId, lang, 'phoneScreenshots', shot, token);
        }
        console.log(`  ✔ [${lang}] Uploaded ${screenshotFiles.length} distinct phoneScreenshots.`);
      }
    }
  }

  console.log('🔄 Attempting to commit Edit session to Google Play...');
  let commitRes = await makeApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}:commit`,
    'POST',
    token
  );

  if (
    commitRes.statusCode === 400 &&
    String(commitRes.body?.error?.message || '').includes('changesNotSentForReview')
  ) {
    console.log('ℹ️ Retrying commit with changesNotSentForReview=true so changes are saved to Publishing overview...');
    commitRes = await makeApiRequest(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}:commit?changesNotSentForReview=true`,
      'POST',
      token
    );
  }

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
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal script error:', err);
  process.exit(1);
});
