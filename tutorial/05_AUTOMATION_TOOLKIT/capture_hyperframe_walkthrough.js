/**
 * LMS Yemen Automated Video Walkthrough & Hyperframe Capture
 * ------------------------------------------------------------
 * Uses Playwright / Browser MCP automation to perform smooth, human-like
 * cursor navigation across LMS Yemen views, recording crisp 60fps MP4s.
 * 
 * Supports:
 * - 9:16 Vertical Video (1080x1920) for TikTok / Instagram Reels / YouTube Shorts
 * - 16:9 Widescreen Video (1920x1080) for Master YouTube Tutorials
 * 
 * Usage:
 *   node capture_hyperframe_walkthrough.js --format=reels --url=http://localhost:5173
 *   node capture_hyperframe_walkthrough.js --format=youtube --url=http://localhost:5173
 */

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUTPUT_DIR = path.join(__dirname, 'recorded_videos');
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Parse CLI arguments without truncating URL query strings containing '='
const args = process.argv.slice(2).reduce((acc, arg) => {
  const clean = arg.replace(/^--/, '');
  const eqIdx = clean.indexOf('=');
  if (eqIdx === -1) {
    acc[clean] = true;
  } else {
    acc[clean.slice(0, eqIdx)] = clean.slice(eqIdx + 1);
  }
  return acc;
}, {});

const FORMAT = args.format === 'youtube' ? '16:9' : '9:16';
const TARGET_URL = args.url || 'http://localhost:5173';

const VIEWPORT = FORMAT === '16:9' 
  ? { width: 1920, height: 1080 } 
  : { width: 1080, height: 1920 };

async function smoothMouseMove(page, startX, startY, endX, endY, steps = 30) {
  for (let i = 1; i <= steps; i++) {
    // Cubic bezier ease-in-out calculation
    const t = i / steps;
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const curX = startX + (endX - startX) * ease;
    const curY = startY + (endY - startY) * ease;
    await page.mouse.move(curX, curY);
    await page.waitForTimeout(16); // ~60fps step
  }
}

async function clickWithVisualRipple(page, x, y) {
  // Inject a visual ripple circle at click position to emphasize the action
  await page.evaluate(({ cx, cy }) => {
    const ripple = document.createElement('div');
    ripple.style.position = 'fixed';
    ripple.style.left = `${cx - 25}px`;
    ripple.style.top = `${cy - 25}px`;
    ripple.style.width = '50px';
    ripple.style.height = '50px';
    ripple.style.borderRadius = '50%';
    ripple.style.backgroundColor = 'rgba(56, 189, 248, 0.6)';
    ripple.style.border = '2px solid #38bdf8';
    ripple.style.pointerEvents = 'none';
    ripple.style.zIndex = '999999';
    ripple.style.animation = 'ripple-effect 0.6s ease-out forwards';
    
    if (!document.getElementById('mcp-ripple-styles')) {
      const style = document.createElement('style');
      style.id = 'mcp-ripple-styles';
      style.textContent = `
        @keyframes ripple-effect {
          0% { transform: scale(0.2); opacity: 1; }
          100% { transform: scale(2.2); opacity: 0; }
        }
      `;
      document.head.appendChild(style);
    }
    document.body.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  }, { cx: x, cy: y });

  await page.mouse.click(x, y);
}

async function runCapture() {
  console.log(`🎬 Launching Browser Recorder for LMS Yemen [Format: ${FORMAT}]...`);
  
  const browser = await chromium.launch({
    headless: !args.headed, // Headless by default for CI/MCP; pass --headed for local debug
  });

  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: {
      dir: OUTPUT_DIR,
      size: VIEWPORT,
    },
    deviceScaleFactor: 2,
    locale: 'ar-YE',
  });

  const page = await context.newPage();

  try {
    console.log(`🌐 Navigating to: ${TARGET_URL}`);
    try {
      await page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 15000 });
    } catch (e) {
      console.log(`⚠️ Network idle timeout, proceeding with initial DOM...`);
    }

    // 1. Scene 1: Initial Hero View & Welcome
    await page.waitForTimeout(2000);

    // 2. Scene 2: Smooth cursor movement towards explicit courses link/CTA
    const exploreBtn =
      (await page.$('text=استكشف المنهج')) ||
      (await page.$('a[href*="/courses"]')) ||
      (await page.$('[data-testid="explore-courses"]'));
    if (exploreBtn) {
      const box = await exploreBtn.boundingBox();
      if (box) {
        console.log(`📍 Moving cursor to Explore button at (${box.x}, ${box.y})...`);
        await smoothMouseMove(page, 200, 200, box.x + box.width / 2, box.y + box.height / 2, 45);
        await page.waitForTimeout(500);
        await clickWithVisualRipple(page, box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(2500);
      }
    }

    // 3. Scene 3: Scroll down smoothly to show courses & offline units
    console.log(`📜 Simulating smooth scroll through course catalog...`);
    for (let i = 0; i < 5; i++) {
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(600);
    }

    await page.waitForTimeout(3000);
    console.log(`💾 Finalizing video recording...`);
  } finally {
    await page.close();
    await context.close();
    await browser.close();
  }

  console.log(`🎉 Master Walkthrough Video recorded successfully in: ${OUTPUT_DIR}`);
}

runCapture().catch(err => {
  console.error('Recording error:', err);
  process.exit(1);
});
