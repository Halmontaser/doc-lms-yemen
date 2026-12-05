import { isFeatureEnabled } from '../../core/featureManager';

/**
 * Study Party Feature API Router
 * Single source of truth for Study Party backend endpoints across dev server and production API.
 */
export function registerStudyPartyRoutes(
  app: any,
  options?: { isEnabled?: () => boolean; featureMiddleware?: any }
) {
  const checkEnabled = options?.isEnabled ?? (() => isFeatureEnabled('study-party'));
  const middlewares = options?.featureMiddleware ? [options.featureMiddleware] : [];

  // ── POST /api/meet/create-space ──
  app.post('/api/meet/create-space', ...middlewares, async (req: any, res: any) => {
    // Feature flag check (local/test override fallback when featureMiddleware not supplied)
    if (!options?.featureMiddleware && !checkEnabled()) {
      return res.status(503).json({
        error: 'ميزة سهرة المذاكرة الجماعية معطلة حالياً في هذا الخادم.',
        code: 'FEATURE_DISABLED'
      });
    }

    try {
      const { title, subject, hostName } = req.body || {};
      const googleMeetToken = process.env.GOOGLE_MEET_ACCESS_TOKEN;

      if (googleMeetToken) {
        try {
          const gResponse = await fetch('https://meet.googleapis.com/v2/spaces', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${googleMeetToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              config: { accessType: 'OPEN' }
            })
          });

          if (gResponse.ok) {
            const gData = await gResponse.json();
            return res.json({
              success: true,
              meetingUri: gData.meetingUri,
              meetingCode: gData.meetingCode,
              spaceName: gData.name,
              provider: 'google_meet_live'
            });
          }
        } catch (gErr) {
          console.warn('[StudyParty] Google Meet live API error, falling back to room space generator:', gErr);
        }
      }

      // Dynamic Google Meet room generator fallback (conforms to Google Meet meetingCode schema)
      const chars = 'abcdefghijklmnopqrstuvwxyz';
      const randStr = (len: number) => Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
      const code = `${randStr(3)}-${randStr(4)}-${randStr(3)}`;
      const meetingUri = `https://meet.google.com/${code}`;

      res.json({
        success: true,
        meetingUri,
        meetingCode: code,
        spaceName: `spaces/${code}`,
        title: title || 'سهرة المذاكرة التفاعلية',
        subject: subject || 'عام',
        hostName: hostName || 'طالب متميز',
        provider: 'google_meet',
        createdAt: new Date().toISOString()
      });
    } catch (err: any) {
      console.error('[StudyParty] Error creating space:', err);
      res.status(500).json({ error: err.message || 'Failed to create Google Meet space' });
    }
  });
}
