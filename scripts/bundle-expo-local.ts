import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

console.log('🚀 [BundleExpoLocal] Building Mobile Web Client Edition...');
const localTempDir = path.resolve('scratch/esbuild-tmp');
fs.mkdirSync(localTempDir, { recursive: true });
try {
  execSync('npm run build:mobile', {
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_APP_EDITION: process.env.VITE_APP_EDITION || 'mobile_client',
      VITE_EXCLUDE_ADMIN_DASHBOARDS: process.env.VITE_EXCLUDE_ADMIN_DASHBOARDS || 'true',
      TEMP: localTempDir,
      TMP: localTempDir,
    },
  });
} finally {
  fs.rmSync(localTempDir, { recursive: true, force: true });
}

const distDir = path.resolve('dist');
const targetAssetsWebDir = path.resolve('lms-yemen-expo/android/app/src/main/assets/web');

// 1. Safety Invariant Check: Verify dist/courses was completely stripped
const distCoursesDir = path.join(distDir, 'courses');
if (fs.existsSync(distCoursesDir)) {
  console.log('⚠️ [BundleExpoLocal] Stripping residual dist/courses...');
  fs.rmSync(distCoursesDir, { recursive: true, force: true });
}

// 2. Ensure target assets directory exists
if (fs.existsSync(targetAssetsWebDir)) {
  fs.rmSync(targetAssetsWebDir, { recursive: true, force: true });
}
fs.mkdirSync(targetAssetsWebDir, { recursive: true });

const EXCLUDED_MOBILE_ASSET_NAMES = new Set([
  'lesson-simulations-manager.html',
  'engyup-logo.png',
  'almotahib-logo.png',
]);

// 3. Helper to copy files recursively
function copyDir(src: string, dest: string) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === 'courses') continue; // Extra safety guard
      copyDir(srcPath, destPath);
    } else {
      if (
        entry.name.endsWith('.apk') ||
        entry.name.endsWith('.aab') ||
        entry.name.endsWith('.map') ||
        entry.name.endsWith('.csv') ||
        entry.name.endsWith('.txt') ||
        EXCLUDED_MOBILE_ASSET_NAMES.has(entry.name)
      ) {
        continue;
      }
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log('📦 [BundleExpoLocal] Synchronizing clean web bundle into Android native assets...');
copyDir(distDir, targetAssetsWebDir);

// 4. Measure size
function getDirSizeBytes(dir: string): number {
  let total = 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += getDirSizeBytes(full);
    } else {
      total += fs.statSync(full).size;
    }
  }
  return total;
}

const totalBytes = getDirSizeBytes(targetAssetsWebDir);
const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`✅ [BundleExpoLocal] Successfully embedded web bundle! Total size: ${totalMB} MB`);

if (totalBytes > 25 * 1024 * 1024) {
  console.warn(`⚠️ [BundleExpoLocal] Advisory: Embedded web bundle size (${totalMB} MB) exceeds 25 MB; verify no unintended media assets were included.`);
} else {
  console.log(`🎉 [SUCCESS] Embedded asset bundle size: ${totalMB} MB (clean structural invariant verified).`);
}
