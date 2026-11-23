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
    title: 'LMS Yemen - المدرسة الذكية',
    shortDescription: 'منصة اليمن التعليمية للمناهج والمعامل والاختبارات التفاعلية دون إنترنت.',
    fullDescription: `منصة "LMS Yemen - المدرسة الرقمية الذكية" هي التطبيق التعليمي التفاعلي الشامل والرائد، المصمم خصيصاً لخدمة طلاب ومعلمي وأولياء أمور الجمهورية اليمنية، لمواكبة المناهج الدراسية الوطنية بأحدث التقنيات الرقمية وأعلى كفاءة في الأداء وخفة الحجم.

تم بناء التطبيق وفق معمارية متطورة تضع في أولوياتها توفير تجربة تعليمية متكاملة وسلسة تعمل بكفاءة على كافة شبكات الاتصال وفي البيئات ذات الاتصال المتقطع أو المنعدم بالإنترنت.

🌟 أبرز الميزات والوظائف التعليمية المتاحة في التطبيق:

1. 📚 تصفح ودراسة المناهج الدراسية دون إنترنت (Offline Mode):
• إمكانية تنزيل الفصول والوحدات والدروس الدراسية مسبقاً وحفظها محلياً على الجهاز.
• تصفح محتوى الدروس والكتب والأنشطة في وضع عدم الاتصال (وضع الطيران) دون الحاجة لأي اتصال بالإنترنت.
• تجربة قراءة تفاعلية سريعة وخفيفة تدعم عرض النصوص والرسوم والوسائط التعليمية.

2. 📝 بنك الأسئلة والاختبارات التفاعلية والوزارية:
• آلاف الأسئلة والتمارين الوزارية المعتمدة لصفوف الشهادة الأساسية (تاسع) والثانوية العامة (علمي وأدبي).
• نمط "التدريب الحر": يمنح الطالب تغذية راجعة فورية وإيضاحات تعليمية لكل إجابة.
• نمط "الاختبار المحاكي": اختبار زمني يحاكي ظروف الامتحانات الوزارية لتقييم الجاهزية والسرعة.
• تصحيح إلكتروني فوري وحساب دقيق للدرجات مع تحليل نقاط القوة وفرص التحسين.

3. 🔬 مكتبة المعامل والمحاكيات العلمية ثلاثية الأبعاد (PhET Labs):
• بيئة محاكاة تفاعلية متطورة لمواد العلوم، الفيزياء، الكيمياء، والأحياء.
• تمكين الطلاب من إجراء التجارب المعملية الرقمية المعقدة واختبار النظريات العلمية بلمسة واحدة.
• تحويل المفاهيم العلمية المجردة إلى تجارب بصرية تفاعلية تفيد الفهم والاستيعاب.

4. 🔄 محرك المزامنة الخلفية التلقائية (Offline-First Sync Engine):
• إنجاز الواجبات وحل الاختبارات ومتابعة الدروس في أي وقت حتى بدون شبكة.
• يقوم التطبيق تلقائياً بجدولة ومزامنة كافة النتائج، النقاط، ومعدلات الإنجاز فور استعادة الاتصال دون مقاطعة الطالب.

5. 🏆 نظام النقاط ولوحة شرف المتفوقين (Gamification):
• تحفيز الطلاب على التعلم المستمر من خلال اكتساب النقاط والأوسمة التعليمية مع إتمام كل درس ونشاط.
• لوحة صدارة تنافسية تبرز المتميزين وتنمي روح الاجتهاد والمثابرة الأكاديمية.

6. 👨‍🏫 بوابة المعلم المتكاملة:
• أدوات رقمية متقدمة للمعلمين لإدارة الحصص والخطط الدراسية.
• استوديو إنشاء الاختبارات والواجبات المخصصة ومشاركتها مع الفصول.
• متابعة دقيقة لنتائج الطلاب وتقييم مستويات الفهم وتحديد الطلاب المحتاجين لدعم أكاديمي.
• إمكانية جدولة وتقديم حصص التقوية والتوجيه التعليمي.

7. 👨‍👩‍👧 لوحة متابعة التحصيل الدراسي لولي الأمر:
• نافذة مخصصة لأولياء الأمور للاطلاع على المسار الأكاديمي للأبناء وتحصيلهم الدراسي أولاً بأول.
• تقارير شاملة عن ساعات الاستذكار، الاختبارات المنجزة، ونسب التحصيل الأسبوعية.

8. ⚡ خفة الحجم والتحسين للأجهزة وشبكات 3G:
• تطبيق فائق السرعة بزمن استجابة قياسي واستهلاك منخفض جداً للذاكرة والبطارية.
• مُحسّن للعمل على مختلف أجهزة الأندرويد والهواتف الاقتصادية وتوفير حزم بيانات الإنترنت.

🔒 الخصوصية وأمان البيانات:
يلتزم تطبيق LMS Yemen بأعلى معايير حماية خصوصية بيانات الطلاب والمعلمين؛ لا يحتوي التطبيق على أي إعلانات تجارية، ويتم تشفير كافة البيانات أثناء النقل عبر بروتوكولات HTTPS/TLS الآمنة.

لأي استفسارات أو دعم فني:
البريد الإلكتروني: support@lms-yemen.com
الموقع الرسمي: https://lms-yemen.com`
  },
  'en-US': {
    title: 'LMS Yemen - Smart School',
    shortDescription: 'Yemen interactive curriculum, labs, and exams with full offline study support.',
    fullDescription: `LMS Yemen (Smart Digital School) is the premier comprehensive interactive learning platform specifically engineered for students, teachers, and parents in the Republic of Yemen. Designed to align with national educational curriculum standards, it delivers state-of-the-art digital tools with lightning-fast performance and ultra-low data consumption.

The application features a robust offline-first architecture, ensuring an uninterrupted and high-quality educational experience across all network conditions and low-connectivity environments.

🌟 Key Features & Educational Capabilities:

1. 📚 Complete Offline Curriculum Browsing & Study (Offline Mode):
• Pre-download textbook units, lessons, and multimedia study materials directly to your device.
• Read and study lesson content in complete Airplane Mode with zero internet dependency.
• Smooth and responsive digital reading experience with local storage of all diagrams and learning activities.

2. 📝 Official Question Banks & Interactive Exam Simulations:
• Thousands of verified ministerial past-paper questions for 9th Grade (Basic Certificate) and Secondary School (Scientific & Literary tracks).
• "Practice Mode": Offers instant feedback, score breakdown, and explanatory notes for each question.
• "Mock Exam Mode": Timed exam simulator replicating official ministerial exam conditions to test speed and readiness.
• Instant automated grading and progress diagnostics highlighting areas of strength and revision targets.

3. 🔬 3D Interactive Virtual Science Labs (PhET Simulations):
• Advanced digital laboratory environment for Physics, Chemistry, and Biology.
• Conduct complex virtual laboratory experiments and test scientific theories with hands-on touch controls.
• Transforms abstract concepts into intuitive, interactive visual experiments.

4. 🔄 Intelligent Background Sync Engine:
• Complete assignments, exercises, and quizzes offline anytime, anywhere.
• The app automatically enqueues and synchronizes study progress, scores, and points the moment an internet connection is re-established.

5. 🏆 Gamified Learning & Honor Roll:
• Encourages self-paced learning through an engaging points and badges reward system.
• Celebrate milestones and climb academic leaderboards to foster healthy motivation.

6. 👨‍🏫 Integrated Teacher Portal:
• Comprehensive management tools for educators to organize lesson schedules and curriculum timelines.
• Built-in Exam Studio to create, customize, and assign homework and quizzes to classes.
• Real-time analytics to evaluate academic progress, identify learning gaps, and deliver targeted guidance.
• Scheduling and coordination tools for tutoring and support sessions.

7. 👨‍👩‍👧 Parent Academic Progress Dashboard:
• Dedicated parent view to follow students' academic trajectory and study milestones.
• Detailed analytics on study time, completed assessments, and weekly progress summaries.

8. ⚡ Lightweight, Fast, and Optimized for 3G Networks:
• Rapid cold-start startup and minimal battery and memory footprint.
• Fully optimized for budget-friendly Android devices and low-bandwidth mobile data networks.

🔒 Privacy and Data Safety:
LMS Yemen adheres to rigorous data protection standards. The platform is completely free of third-party advertisements, and all data transmissions are secured using enterprise-grade HTTPS/TLS encryption.

Support & Inquiries:
Email: support@lms-yemen.com
Official Website: https://lms-yemen.com`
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
