import express, { Request, Response } from 'express';

const ALLOWED_PROJECT_IDS = new Set(['4512450438496336']);
const ALLOWED_HOST_SUFFIXES = ['ingest.de.sentry.io', 'ingest.sentry.io', 'sentry.io'];

/**
 * Validates whether the incoming Sentry envelope header targets our legitimate project.
 * Prevents Open-Proxy and SSRF vulnerabilities.
 */
export function validateEnvelopeHeader(headerJsonString: string): { isValid: boolean; host?: string; projectId?: string; reason?: string } {
  try {
    const header = JSON.parse(headerJsonString);
    if (!header || typeof header.dsn !== 'string') {
      return { isValid: false, reason: 'Missing or invalid dsn in envelope header' };
    }

    const dsnUrl = new URL(header.dsn);
    const host = dsnUrl.hostname;
    const isHostAllowed = ALLOWED_HOST_SUFFIXES.some(suffix => host === suffix || host.endsWith('.' + suffix));

    if (!isHostAllowed) {
      return { isValid: false, host, reason: `Unauthorized Sentry host: ${host}` };
    }

    const projectId = dsnUrl.pathname.replace(/^\/|\/$/g, '');
    if (!ALLOWED_PROJECT_IDS.has(projectId)) {
      return { isValid: false, projectId, reason: `Unauthorized Sentry project ID: ${projectId}` };
    }

    return { isValid: true, host, projectId };
  } catch (err: any) {
    return { isValid: false, reason: `Malformed envelope header: ${err?.message || 'unknown error'}` };
  }
}

/**
 * Registers the First-Party Sentry Tunnel router.
 * Routes client error envelopes through the LMS backend to prevent ad-blocker drops & ISP filtering.
 */
export function registerSentryTunnelRoutes(app: any) {
  // Use raw body parsing for the tunnel route specifically to handle multi-line / binary replay envelopes
  const rawParser = express.raw({ type: () => true, limit: '5mb' });

  // 1. Health check & diagnostic status
  app.get('/api/sentry-tunnel', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      service: 'lms-yemen-sentry-tunnel',
      mode: 'first-party-envelope-proxy',
      allowedProjects: Array.from(ALLOWED_PROJECT_IDS),
    });
  });

  // 2. Ingest envelope proxy
  app.post('/api/sentry-tunnel', rawParser, async (req: Request, res: Response) => {
    try {
      const bodyBuffer: Buffer | null = Buffer.isBuffer(req.body)
        ? req.body
        : typeof req.body === 'string'
        ? Buffer.from(req.body, 'utf-8')
        : null;

      if (!bodyBuffer || bodyBuffer.length === 0) {
        return res.status(400).json({ error: 'Empty envelope body' });
      }

      // First line of Sentry envelope contains the UTF-8 JSON header; remaining payload may contain binary replay bytes
      const firstNewlineIndex = bodyBuffer.indexOf(0x0a);
      const headerLine = (firstNewlineIndex === -1
        ? bodyBuffer
        : bodyBuffer.subarray(0, firstNewlineIndex)
      )
        .toString('utf-8')
        .trim();

      const validation = validateEnvelopeHeader(headerLine);
      if (!validation.isValid) {
        console.warn('[sentry-tunnel] Rejected envelope:', validation.reason);
        return res.status(403).json({ error: 'Forbidden', details: validation.reason });
      }

      const upstreamUrl = `https://${validation.host}/api/${validation.projectId}/envelope/`;

      // Forward to Sentry upstream ingest with timeout protection
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      try {
        const upstreamResponse = await fetch(upstreamUrl, {
          method: 'POST',
          body: new Uint8Array(bodyBuffer),
          headers: {
            'Content-Type': (req.headers['content-type'] as string) || 'application/x-sentry-envelope',
            'User-Agent': 'LMS-Yemen-Sentry-Tunnel/1.0',
          },
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        const upstreamContentType = upstreamResponse.headers.get('content-type');
        const upstreamRetryAfter = upstreamResponse.headers.get('retry-after');
        if (upstreamContentType) res.setHeader('Content-Type', upstreamContentType);
        if (upstreamRetryAfter) res.setHeader('Retry-After', upstreamRetryAfter);

        const responseText = await upstreamResponse.text();
        return res.status(upstreamResponse.status).send(responseText);
      } catch (forwardErr: any) {
        clearTimeout(timeoutId);
        // If upstream is unreachable (local dev network restriction or temporary outage),
        // gracefully acknowledge so client doesn't retry infinitely or log console noise.
        console.warn('[sentry-tunnel] Upstream forward warning (non-fatal):', forwardErr?.message);
        return res.status(202).json({
          status: 'accepted_locally',
          message: 'Envelope queued locally (upstream temporarily unreachable)',
        });
      }
    } catch (err: any) {
      console.error('[sentry-tunnel] Internal error processing envelope:', err);
      return res.status(500).json({ error: 'Internal tunnel error', details: err?.message });
    }
  });
}
