import type { Request, Response } from 'express';
import { captureServerMessage } from './sentry';

interface TelemetryEventPayload {
  id: string;
  type: string;
  name: string;
  timestamp: number;
  level: string;
  payload: Record<string, any>;
  networkState?: {
    isConnected: boolean | null;
    type?: string;
    isInternetReachable?: boolean | null;
    latencyMs?: number;
  };
  appVersion: string;
  os: string;
  osVersion: string | number;
}

// In-memory telemetry buffer for real-time aggregation and health checks
interface TelemetryStats {
  totalReceived: number;
  fatalCount: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  lastReceivedAt: string | null;
  avgColdStartMs: number;
  coldStartSamples: number;
  persistErrors: number;
  lastPersistError: string | null;
}

const stats: TelemetryStats = {
  totalReceived: 0,
  fatalCount: 0,
  errorCount: 0,
  warningCount: 0,
  infoCount: 0,
  lastReceivedAt: null,
  avgColdStartMs: 0,
  coldStartSamples: 0,
  persistErrors: 0,
  lastPersistError: null,
};

// Yemen MoE Student Privacy Sanitizer
function scrubEventPII(event: TelemetryEventPayload): TelemetryEventPayload {
  const sanitized = { ...event };
  if (sanitized.payload && typeof sanitized.payload === 'object') {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(sanitized.payload)) {
      const lower = k.toLowerCase();
      if (
        lower.includes('token') ||
        lower.includes('password') ||
        lower.includes('secret') ||
        lower.includes('email') ||
        lower.includes('phone')
      ) {
        continue;
      }
      clean[k] = v;
    }
    sanitized.payload = clean;
  }
  return sanitized;
}

export function registerTelemetryRoutes(app: any, getSupabaseAdmin?: () => any) {
  /**
   * POST /api/v1/telemetry/report
   * Batch ingest for Android and client telemetry events
   */
  app.post('/api/v1/telemetry/report', (req: Request, res: Response) => {
    try {
      const { events } = req.body;
      if (!Array.isArray(events) || events.length === 0) {
        return res.status(400).json({ error: 'events array is required' });
      }

      const clientVersion = req.headers['x-client-version'] || 'unknown';
      const clientPlatform = req.headers['x-platform'] || 'unknown';
      const rowsToPersist: any[] = [];

      for (const rawEvent of events) {
        const event = scrubEventPII(rawEvent);
        stats.totalReceived += 1;
        stats.lastReceivedAt = new Date().toISOString();

        if (event.level === 'fatal') {
          stats.fatalCount += 1;
          captureServerMessage(`[Android Fatal Crash] ${event.name}`, 'fatal', {
            eventId: event.id,
            os: event.os || clientPlatform,
            version: event.appVersion || clientVersion,
            details: event.payload,
            network: event.networkState,
          });
        } else if (event.level === 'error') {
          stats.errorCount += 1;
          captureServerMessage(`[Android Telemetry Error] ${event.name}`, 'error', {
            eventId: event.id,
            details: event.payload,
          });
        } else if (event.level === 'warning') {
          stats.warningCount += 1;
        } else {
          stats.infoCount += 1;
        }

        // Aggregate cold start performance metric
        if (event.name === 'app_cold_start' && typeof event.payload?.durationMs === 'number') {
          const duration = event.payload.durationMs;
          const currentTotal = stats.avgColdStartMs * stats.coldStartSamples;
          stats.coldStartSamples += 1;
          stats.avgColdStartMs = Math.round((currentTotal + duration) / stats.coldStartSamples);
        }

        rowsToPersist.push({
          id: String(event.id || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`).slice(0, 120),
          event_type: String(event.type || 'info').slice(0, 40),
          name: String(event.name || 'event').slice(0, 120),
          level: String(event.level || 'info').slice(0, 20),
          app_version: String(event.appVersion || clientVersion).slice(0, 30),
          os: String(event.os || clientPlatform).slice(0, 24),
          duration_ms: typeof event.payload?.durationMs === 'number' ? Math.round(event.payload.durationMs) : null,
          latency_ms: typeof event.networkState?.latencyMs === 'number' ? Math.round(event.networkState.latencyMs) : null,
          payload: event.payload || {},
        });
      }

      // Persist asynchronously when Supabase admin is wired, preserving non-blocking 202 response
      try {
        const client = getSupabaseAdmin ? getSupabaseAdmin() : null;
        if (client && rowsToPersist.length > 0) {
          Promise.resolve(
            client.from('mobile_telemetry_events').upsert(rowsToPersist, { onConflict: 'id' })
          )
            .then((result: any) => {
              if (result?.error) {
                stats.persistErrors += 1;
                stats.lastPersistError = result.error.message || 'Supabase upsert error';
                console.warn('[Telemetry Persist Warning]:', stats.lastPersistError);
              }
            })
            .catch((err: any) => {
              stats.persistErrors += 1;
              stats.lastPersistError = err?.message || 'Supabase upsert failed';
              console.warn('[Telemetry Persist Error]:', stats.lastPersistError);
            });
        }
      } catch (err: any) {
        stats.persistErrors += 1;
        stats.lastPersistError = err?.message || 'Telemetry persist setup failed';
        console.warn('[Telemetry Persist Exception]:', stats.lastPersistError);
      }

      return res.status(202).json({
        success: true,
        receivedCount: events.length,
        processedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[Telemetry Router Error]:', err);
      return res.status(500).json({ error: 'Failed to ingest telemetry', details: err?.message });
    }
  });

  /**
   * GET /api/v1/telemetry/settings and /api/v1/config/telemetry_settings
   * Dynamic remote control for client telemetry sampling and flags
   */
  app.get(['/api/v1/telemetry/settings', '/api/v1/config/telemetry_settings'], (_req: Request, res: Response) => {
    res.json({
      success: true,
      data: {
        telemetry_enabled: true,
        sample_rate: 0.2, // 20% sample for normal info traces
        error_sample_rate: 1.0, // 100% capture for errors and crashes
        max_buffer_size: 100,
        ping_endpoint: '/api/health',
        google_play_vitals: {
          target_max_crash_rate_pct: 1.09,
          target_max_anr_rate_pct: 0.47,
          target_max_cold_start_ms: 5000,
        },
        yemen_privacy_standard: 'MOE_PDPL_PII_SCRUBBED',
      },
    });
  });

  /**
   * GET /api/v1/telemetry/stats
   * Real-time diagnostic statistics for LMS operations team
   */
  app.get('/api/v1/telemetry/stats', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      service: 'lms-yemen-telemetry',
      metrics: stats,
    });
  });

  /**
   * GET /api/v1/telemetry/events
   * Latest sanitized mobile telemetry events from Supabase with level/name summary
   */
  app.get('/api/v1/telemetry/events', async (req: Request, res: Response) => {
    try {
      const client = getSupabaseAdmin ? getSupabaseAdmin() : null;
      if (!client) {
        return res.json({ success: true, events: [], summary: { byLevel: {}, topNames: [] } });
      }
      const requestedLimit = Math.min(Math.max(parseInt(String(req.query.limit || '50'), 10) || 50, 1), 100);
      const { data, error } = await client
        .from('mobile_telemetry_events')
        .select('id, event_type, name, level, app_version, os, duration_ms, latency_ms, payload, created_at')
        .order('created_at', { ascending: false })
        .limit(requestedLimit);

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      const events = (data || []).map((row: any) =>
        scrubEventPII({
          id: row.id,
          type: row.event_type,
          name: row.name,
          timestamp: row.created_at ? Date.parse(row.created_at) : Date.now(),
          level: row.level,
          payload: row.payload || {},
          appVersion: row.app_version,
          os: row.os,
          osVersion: '',
        })
      );

      const byLevel: Record<string, number> = {};
      const byName: Record<string, number> = {};
      for (const ev of events) {
        byLevel[ev.level] = (byLevel[ev.level] || 0) + 1;
        byName[ev.name] = (byName[ev.name] || 0) + 1;
      }
      const topNames = Object.entries(byName)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name, count]) => ({ name, count }));

      return res.json({
        success: true,
        events,
        summary: { byLevel, topNames, persistErrors: stats.persistErrors },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to read telemetry events' });
    }
  });
}
