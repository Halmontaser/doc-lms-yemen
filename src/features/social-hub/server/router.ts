import { isFeatureEnabled } from '../../core/featureManager';

/**
 * Social Hub Feature API Router
 * Single source of truth for Social Hub backend endpoints across dev server and production API.
 */
export function registerSocialHubRoutes(
  app: any,
  options?: { isEnabled?: () => boolean; featureMiddleware?: any }
) {
  const checkEnabled = options?.isEnabled ?? (() => isFeatureEnabled('social-hub'));
  const middlewares = options?.featureMiddleware ? [options.featureMiddleware] : [];

  // ── GET /api/social/status ──
  app.get('/api/social/status', ...middlewares, (req: any, res: any) => {
    const isEnabled = options?.featureMiddleware ? true : checkEnabled();
    if (!isEnabled) {
      return res.status(503).json({
        error: 'ميزة عالم الأصدقاء معطلة حالياً في هذا الخادم.',
        code: 'FEATURE_DISABLED',
        status: 'disabled'
      });
    }

    res.json({
      feature: 'social-hub',
      status: 'active',
      timestamp: new Date().toISOString()
    });
  });
}
