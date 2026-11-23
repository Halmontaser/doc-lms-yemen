import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// 1. Load local .env
dotenv.config();

const BASE_URL = process.env.STRIX_BASE_URL || 'https://app.strix.ai/api/v1';
const RAW_TOKEN = process.env.STRIX_API_TOKEN || '';
export const DEFAULT_DOMAIN_ID = process.env.STRIX_DOMAIN_ID || '639e649c-e867-45a2-bde0-c25a0b7de599';

export function maskToken(token: string): string {
  if (!token) return '(none)';
  if (token.length <= 12) return '***';
  return `${token.slice(0, 10)}...${token.slice(-4)}`;
}

export interface StrixRequestOptions {
  method?: string;
  body?: any;
  token?: string;
  workspaceId?: string;
}

export async function strixRequest<T = any>(
  endpoint: string, 
  options: StrixRequestOptions = {}
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const token = options.token !== undefined ? options.token : RAW_TOKEN;
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Missing STRIX_API_TOKEN. Please set STRIX_API_TOKEN in your .env file or environment.'
    };
  }

  const url = `${BASE_URL.replace(/\/+$/, '')}/${endpoint.replace(/^\/+/, '')}`;
  const headers: Record<string, string> = {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/json',
    'User-Agent': 'LMS-Yemen-Strix-Client/1.0'
  };

  const workspaceId = options.workspaceId || process.env.STRIX_WORKSPACE_ID;
  if (workspaceId) {
    headers['X-Workspace-Id'] = workspaceId;
  }

  if (options.body && options.method !== 'GET') {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    const contentType = res.headers.get('content-type') || '';
    let responseData: any;

    if (contentType.includes('application/json')) {
      responseData = await res.json();
    } else {
      responseData = await res.text();
    }

    if (!res.ok) {
      let errMsg = `HTTP ${res.status} ${res.statusText}`;
      if (typeof responseData === 'object' && responseData !== null) {
        errMsg = responseData.message || responseData.error || responseData.detail || JSON.stringify(responseData);
      } else if (typeof responseData === 'string' && responseData) {
        errMsg = responseData;
      }
      return { ok: false, status: res.status, error: errMsg, data: responseData };
    }

    return { ok: true, status: res.status, data: responseData };
  } catch (err: any) {
    return { ok: false, status: 0, error: err.message || String(err) };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBCOMMAND IMPLEMENTATIONS
// ─────────────────────────────────────────────────────────────────────────────

export async function checkAuth(): Promise<boolean> {
  console.log('\n======================================================');
  console.log('   Strix Cloud Integration: Pre-Flight Auth Check     ');
  console.log('======================================================');
  console.log(`Endpoint:    ${BASE_URL}`);
  console.log(`Token:       ${maskToken(RAW_TOKEN)}`);
  console.log(`Workspace:   ${process.env.STRIX_WORKSPACE_ID || '(default)'}`);

  if (!RAW_TOKEN) {
    console.error('\n❌ ERROR: STRIX_API_TOKEN is not defined in .env.');
    return false;
  }

  // 1. Workspaces
  console.log('\n[1/3] Verifying Workspaces & Organizations...');
  const wsRes = await strixRequest('workspaces');
  let currentWorkspaceId = process.env.STRIX_WORKSPACE_ID || '';

  if (wsRes.ok) {
    console.log('  ✔ Workspaces query: SUCCESS');
    const workspaces = wsRes.data?.workspaces || (Array.isArray(wsRes.data) ? wsRes.data : []);
    for (const ws of workspaces) {
      console.log(`    - [${ws.id}] ${ws.name} (Role: ${ws.role}${ws.current ? ' | CURRENT' : ''})`);
      if (ws.current && !currentWorkspaceId) {
        currentWorkspaceId = ws.id;
      }
    }
  } else {
    console.warn(`  ⚠ Workspaces returned: [${wsRes.status}] ${wsRes.error}`);
  }

  // 2. Credits / Billing
  console.log('\n[2/3] Checking Credits & Billing...');
  const creditsRes = await strixRequest('credits', { workspaceId: currentWorkspaceId });
  if (creditsRes.ok) {
    console.log('  ✔ Credits query: SUCCESS');
    console.log('    Data:', JSON.stringify(creditsRes.data, null, 2));
  } else {
    console.log(`  ℹ Credits endpoint: [${creditsRes.status}] ${creditsRes.error?.slice(0, 100)}...`);
  }

  // 3. User info
  console.log('\n[3/3] Checking User Session...');
  const userRes = await strixRequest('user', { workspaceId: currentWorkspaceId });
  if (userRes.ok) {
    console.log('  ✔ User query: SUCCESS');
    console.log('    User:', JSON.stringify(userRes.data, null, 2));
  } else {
    console.log(`  ℹ User endpoint: [${userRes.status}] ${userRes.error?.slice(0, 100)}...`);
  }

  const isHealthy = wsRes.ok || creditsRes.ok || userRes.ok;
  if (isHealthy) {
    console.log('\n✨ Strix Cloud authentication succeeded!');
  } else {
    console.error('\n❌ All auth checks failed. Please verify your token.');
  }
  return isHealthy;
}

export async function listAssets(): Promise<any> {
  console.log('\n======================================================');
  console.log('   Strix Cloud Assets: Domains & Repositories         ');
  console.log('======================================================');

  console.log('\n[1/2] Registered Domains:');
  const domainsRes = await strixRequest('domains');
  if (domainsRes.ok) {
    const list = Array.isArray(domainsRes.data) ? domainsRes.data : (domainsRes.data?.items || domainsRes.data?.domains || domainsRes.data?.data || []);
    if (list.length === 0) {
      console.log('  (No registered domains found)');
    } else {
      console.table(list.map((d: any) => ({
        id: d.id || d.domain_id,
        domain: d.domain || d.name,
        verified: d.verified || d.is_verified || false,
        asset_type: d.asset_type || d.type
      })));
    }
  } else {
    console.error(`  Failed to fetch domains: [${domainsRes.status}] ${domainsRes.error}`);
  }

  console.log('\n[2/2] Registered Repositories:');
  const reposRes = await strixRequest('repos');
  if (reposRes.ok) {
    const list = Array.isArray(reposRes.data) ? reposRes.data : (reposRes.data?.items || reposRes.data?.repositories || reposRes.data?.data || []);
    if (list.length === 0) {
      console.log('  (No registered repositories found)');
    } else {
      console.table(list.map((r: any) => ({
        id: r.id || r.repository_id,
        name: r.full_name || r.name,
        provider: r.provider
      })));
    }
  } else {
    console.error(`  Failed to fetch repos: [${reposRes.status}] ${reposRes.error}`);
  }

  return { domains: domainsRes.data, repos: reposRes.data };
}

export async function listScans(): Promise<any> {
  console.log('\n======================================================');
  console.log('   Strix Cloud: Recent Pentest Scans                 ');
  console.log('======================================================');
  const res = await strixRequest('scans');
  if (res.ok) {
    const list = Array.isArray(res.data) ? res.data : (res.data?.items || res.data?.scans || res.data?.data || []);
    if (list.length === 0) {
      console.log('  (No scans found in this workspace)');
    } else {
      console.table(list.map((s: any) => ({
        id: s.id || s.scan_id,
        title: s.title || '(untitled)',
        status: s.status,
        engagement_type: s.engagement_type,
        created_at: s.created_at
      })));
    }
    return list;
  } else {
    console.error(`  Failed to list scans: [${res.status}] ${res.error}`);
    return null;
  }
}

export async function addDomain(domain: string = 'lms-yemen.com'): Promise<any> {
  console.log(`\nRegistering domain "${domain}" as asset_type="web_app"...`);
  const res = await strixRequest('domains', {
    method: 'POST',
    body: {
      domain,
      asset_type: 'web_app'
    }
  });

  if (res.ok) {
    console.log('✔ Successfully registered domain:');
    console.log(JSON.stringify(res.data, null, 2));
    return res.data;
  } else {
    console.error(`❌ Failed to register domain: [${res.status}] ${res.error}`);
    return null;
  }
}

export async function verifyDomain(domainId: string): Promise<any> {
  console.log(`\nRequesting verification challenge for domain ID "${domainId}"...`);
  const res = await strixRequest(`domains/${domainId}/verify`, { method: 'POST' });
  if (res.ok) {
    console.log('✔ Domain verification status:');
    console.log(JSON.stringify(res.data, null, 2));
    return res.data;
  } else {
    console.error(`❌ Domain verification request failed: [${res.status}] ${res.error}`);
    return null;
  }
}

export async function startScan(targetDomainId: string): Promise<any> {
  console.log(`\nLaunching Managed Pentest on Strix Cloud...`);
  console.log(`Target Domain ID: ${targetDomainId}`);

  const payload = {
    engagement_type: 'live_test',
    domain_ids: [targetDomainId],
    focus: 'IDOR, BFLA, SSRF, broken authentication, multi-tenant isolation, role escalation',
    context: 'LMS Yemen educational portal (https://lms-yemen.com). Focus on role separation, parental linking codes, student registration, and tutoring bookings.',
    notify_on_completion: true
  };

  const res = await strixRequest('scans', {
    method: 'POST',
    body: payload
  });

  if (res.ok) {
    console.log('✔ Scan initiated successfully:');
    console.log(JSON.stringify(res.data, null, 2));
    return res.data;
  } else {
    console.error(`❌ Scan launch failed: [${res.status}] ${res.error}`);
    return null;
  }
}

export async function getScanStatus(scanId: string): Promise<any> {
  const res = await strixRequest(`scans/${scanId}`);
  if (res.ok) {
    const s = res.data;
    console.log(`\nScan [${scanId}] Status: ${s.status || 'unknown'}`);
    console.log(`Title: ${s.title || '(untitled)'}`);
    if (s.findings) {
      console.log('Findings Summary:', JSON.stringify(s.findings, null, 2));
    }
    return s;
  } else {
    console.error(`❌ Failed to fetch scan status: [${res.status}] ${res.error}`);
    return null;
  }
}

export async function downloadReport(scanId: string, outputDir: string = process.cwd()): Promise<any> {
  console.log(`\nFetching SARIF and findings for Scan ID: ${scanId}...`);
  const sarifRes = await strixRequest(`scans/${scanId}/sarif`);

  if (sarifRes.ok) {
    const sarifPath = path.join(outputDir, 'findings.sarif');
    const sarifContent = typeof sarifRes.data === 'string' ? sarifRes.data : JSON.stringify(sarifRes.data, null, 2);
    fs.writeFileSync(sarifPath, sarifContent, 'utf8');
    console.log(`✔ SARIF report written to: ${sarifPath}`);
  } else {
    console.warn(`⚠ SARIF export not available: [${sarifRes.status}] ${sarifRes.error}`);
  }

  // Also fetch full scan details for summary
  const scanRes = await strixRequest(`scans/${scanId}`);
  if (scanRes.ok && scanRes.data?.vulnerabilities) {
    const vulnSummaryPath = path.join(outputDir, 'strix-findings-summary.md');
    const vulns = scanRes.data.vulnerabilities || [];
    let md = `# Strix Cloud Pentest Findings Summary\n\n`;
    md += `**Scan ID:** ${scanId}\n`;
    md += `**Status:** ${scanRes.data.status}\n`;
    md += `**Total Vulnerabilities:** ${vulns.length}\n\n`;
    md += `| Severity | Title | Endpoint | Method | Status |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- |\n`;

    for (const v of vulns) {
      md += `| ${v.severity?.toUpperCase()} | ${v.title} | \`${v.endpoint || 'N/A'}\` | ${v.method || 'GET'} | ${v.status} |\n`;
    }

    fs.writeFileSync(vulnSummaryPath, md, 'utf8');
    console.log(`✔ Markdown summary written to: ${vulnSummaryPath}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CLI DISPATCHER
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'check';

  switch (command) {
    case 'check':
      await checkAuth();
      break;

    case 'assets':
      await listAssets();
      break;

    case 'scans':
      await listScans();
      break;

    case 'add-domain': {
      const domain = args[1] || 'lms-yemen.com';
      await addDomain(domain);
      break;
    }

    case 'verify': {
      const domainId = args[1] || DEFAULT_DOMAIN_ID;
      await verifyDomain(domainId);
      break;
    }

    case 'scan':
    case 'scan:start': {
      const targetDomainId = args[1] || DEFAULT_DOMAIN_ID;
      await startScan(targetDomainId);
      break;
    }

    case 'status':
    case 'scan:status': {
      const scanId = args[1];
      if (!scanId) {
        console.error('Usage: tsx scripts/strix-cloud-client.ts scan:status <scan-id>');
        process.exit(1);
      }
      await getScanStatus(scanId);
      break;
    }

    case 'report': {
      const scanId = args[1];
      if (!scanId) {
        console.error('Usage: tsx scripts/strix-cloud-client.ts report <scan-id>');
        process.exit(1);
      }
      await downloadReport(scanId);
      break;
    }

    default:
      console.log(`Unknown command: ${command}`);
      console.log('Available commands: check | assets | scans | add-domain | verify | scan:start | scan:status | report');
      process.exit(1);
  }
}

// Run CLI only when executed directly, not when imported by test suites
const isMain = process.argv[1] && (
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) ||
  process.argv[1].endsWith('strix-cloud-client.ts')
);

if (isMain) {
  main().catch((err) => {
    console.error('Fatal client error:', err);
    process.exit(1);
  });
}
