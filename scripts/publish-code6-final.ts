import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import https from 'https';

interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  token_uri: string;
}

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
            resolve(JSON.parse(body).access_token);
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

async function uploadAab(token: string, pkg: string, editId: string, filePath: string): Promise<any> {
  const stat = fs.statSync(filePath);
  console.log(`📦 Uploading ${filePath} (${(stat.size / 1024 / 1024).toFixed(2)} MB)...`);
  return new Promise((resolve, reject) => {
    const req = https.request(
      `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${pkg}/edits/${editId}/bundles?uploadType=media`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/octet-stream',
          'Content-Length': stat.size,
        },
      },
      res => {
        let body = '';
        res.on('data', chunk => (body += chunk));
        res.on('end', () => {
          try {
            resolve({ statusCode: res.statusCode || 0, body: JSON.parse(body) });
          } catch {
            resolve({ statusCode: res.statusCode || 0, body });
          }
        });
      }
    );
    req.on('error', reject);
    fs.createReadStream(filePath).pipe(req);
  });
}

export async function publishPipeline() {
  const keyPath = path.resolve('lms-yemen-expo/secrets/google-play-api-key.json');
  const key: ServiceAccountKey = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  const token = await getAccessToken(key);
  const pkg = 'com.lmsyemen.expo';

  console.log('🔄 Creating clean Play Console edit session...');
  const editRes = await makeApiRequest(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits`,
    'POST',
    token
  );

  const editId = editRes.body.id;
  console.log(`✅ Edit session created: ${editId}`);

  // Upload AAB
  const aabPath = path.resolve('lms-yemen-production-v1.0.0-code6-sdk36.aab');
  const uploadRes = await uploadAab(token, pkg, editId, aabPath);
  console.log(`✅ AAB Upload Result (${uploadRes.statusCode}):`, uploadRes.body);

  // Update listings
  const arListing = {
    title: 'LMS Yemen منصة اليمن التعليمية',
    shortDescription: 'منصة تعليمية إلكترونية للطلاب والمعلمين لمتابعة الدروس والاختبارات التفاعلية.',
    fullDescription: 'منصة LMS Yemen هي تطبيق تعليمي يتيح للطلاب والمعلمين في اليمن الوصول إلى المحتوى الدراسي والأنشطة الرقمية.\n\nالميزات والوظائف المتاحة في التطبيق:\n• استعراض الفصول والوحدات الدراسية والدروس التعليمية بشكل منظم وسلس.\n• إجراء التمارين والاختبارات التفاعلية مع معرفة النتيجة فور الانتهاء.\n• مكتبة المعامل العلمية التفاعلية ثلاثية الأبعاد لمواد العلوم والفيزياء والكيمياء والأحياء.\n• لوحة تحكم مخصصة لمتابعة تقدم الطالب الدراسي وسجل الأنشطة والدروس المكتملة.\n• أدوات مخصصة للمعلم لإدارة الحصص وتقييم أداء الطلاب ومتابعة نتائجهم.\n• إمكانية تصفح المواد الدراسية الأساسية المحفوظة محلياً بسرعة ودون الحاجة لاتصال مستمر بالإنترنت.\n\nتطبيق خفيف وسريع، متوافق مع كافة أجهزة الأندرويد ومصمم لدعم الطلاب في مسيرتهم التعليمية.'
  };
  const enListing = {
    title: 'LMS Yemen Educational Platform',
    shortDescription: 'E-learning platform for Yemeni students and teachers with interactive lessons.',
    fullDescription: 'LMS Yemen is an educational mobile application designed for students and teachers to access digital lessons and study activities.\n\nKey Features & Functionality:\n• Interactive course curriculum browsing structured by grade and subject.\n• Self-paced quizzes and interactive exercises with immediate scoring.\n• 3D interactive science laboratory simulations (Physics, Chemistry, Biology).\n• Student progress tracking with personalized study activity records.\n• Teacher dashboard tools to review student achievements and assignments.\n• Lightweight offline viewing for saved study units and textbooks.\n\nOptimized for fast performance and low data consumption across all Android devices.'
  };

  await makeApiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/listings/ar`, 'PUT', token, arListing);
  await makeApiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/listings/en-US`, 'PUT', token, enListing);
  console.log('✅ Store listings updated (AR & EN).');

  // Assign to Internal track
  const trackUpdate = {
    track: 'internal',
    releases: [
      {
        name: '1.0.0 (Code 6 - SDK 36)',
        versionCodes: ['6'],
        status: 'completed',
        releaseNotes: [
          {
            language: 'ar',
            text: 'إصدار الإنتاج الرسمي المحدث برقم 6: دعم نظام Android 16 (SDK 36) وتحسين توافق الأجهزة.'
          },
          {
            language: 'en-US',
            text: 'Production release 1.0.0 (Code 6): Android 16 (SDK 36) support and enhanced device compatibility.'
          }
        ]
      }
    ]
  };

  const trackRes = await makeApiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}/tracks/internal`, 'PUT', token, trackUpdate);
  console.log(`✅ Track updated (${trackRes.statusCode}):`, trackRes.body);

  // Commit
  console.log('🔄 Committing release...');
  const commitRes = await makeApiRequest(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits/${editId}:commit`, 'POST', token);
  console.log(`\nCommit HTTP Status: ${commitRes.statusCode}`);
  if (commitRes.statusCode === 200) {
    console.log('🎉🎉🎉 [SUCCESS] Version Code 6 successfully PUBLISHED to Google Play Internal Testing!');
  } else {
    console.log('Commit Response:', JSON.stringify(commitRes.body, null, 2));
  }
  return commitRes.statusCode === 200;
}

publishPipeline().catch(console.error);
