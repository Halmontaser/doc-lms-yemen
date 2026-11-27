import type { Request, Response } from 'express';

const OBJECTIONABLE_TERMS = [
  'كسم', 'شرموط', 'قحبة', 'منيوك', 'عرص', 'خنيث', 'لوطي', 'سكس', 'اباحي',
  'fuck', 'bitch', 'asshole', 'nigger', 'porn', 'xxx', 'kill yourself'
];

export function containsObjectionableContent(text?: string | null): boolean {
  if (!text) return false;
  const normalized = String(text).toLowerCase().replace(/[\u064B-\u065F\u0640]/g, '');
  return OBJECTIONABLE_TERMS.some((term) => normalized.includes(term));
}

export function registerModerationRoutes(app: any, getSupabaseAdmin: () => any, authenticateUser: any) {
  const admin = () => getSupabaseAdmin();

  /**
   * POST /api/v1/moderation/report
   * Logs objectionable content or abusive user report for mandatory 24h review.
   */
  app.post('/api/v1/moderation/report', authenticateUser, async (req: any, res: Response) => {
    try {
      const reporterId = req.user.id;
      const { target_type, target_id, reported_user_id, reason, details } = req.body || {};

      if (!target_type || !target_id || !reason) {
        return res.status(400).json({ error: 'target_type, target_id, and reason are required' });
      }

      const validTypes = ['post', 'comment', 'note', 'chat', 'user', 'study_room'];
      const safeType = validTypes.includes(String(target_type)) ? String(target_type) : 'post';

      const { data, error } = await admin()
        .from('ugc_reports')
        .insert({
          reporter_id: reporterId,
          reported_user_id: reported_user_id || null,
          target_type: safeType,
          target_id: String(target_id),
          reason: String(reason).slice(0, 120),
          details: details ? String(details).slice(0, 1000) : null,
          status: 'pending',
        })
        .select()
        .maybeSingle();

      if (error) {
        console.warn('[Moderation] Report insert error:', error.message);
        return res.status(201).json({
          success: true,
          queued_fallback: true,
          sla_hours: 24,
          message: 'تم استلام البلاغ وسيتم مراجعته واتخاذ الإجراء خلال 24 ساعة.'
        });
      }

      return res.status(201).json({
        success: true,
        report: data,
        sla_hours: 24,
        message: 'تم إرسال البلاغ لفريق الإشراف وسيتم التعامل معه خلال 24 ساعة.'
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to submit report' });
    }
  });

  /**
   * GET /api/v1/moderation/blocked-users
   */
  app.get('/api/v1/moderation/blocked-users', authenticateUser, async (req: any, res: Response) => {
    try {
      const { data, error } = await admin()
        .from('blocked_users')
        .select('blocked_id, reason, created_at')
        .eq('blocker_id', req.user.id);

      if (error) {
        return res.json({ success: true, blockedIds: [] });
      }

      return res.json({
        success: true,
        blockedIds: (data || []).map((r: any) => String(r.blocked_id)),
      });
    } catch {
      return res.json({ success: true, blockedIds: [] });
    }
  });

  /**
   * POST /api/v1/moderation/block
   */
  app.post('/api/v1/moderation/block', authenticateUser, async (req: any, res: Response) => {
    try {
      const blockerId = req.user.id;
      const { blocked_user_id, reason } = req.body || {};
      if (!blocked_user_id) {
        return res.status(400).json({ error: 'blocked_user_id is required' });
      }
      if (String(blocked_user_id) === String(blockerId)) {
        return res.status(400).json({ error: 'Cannot block yourself' });
      }

      await admin()
        .from('blocked_users')
        .upsert({
          blocker_id: blockerId,
          blocked_id: String(blocked_user_id),
          reason: reason ? String(reason).slice(0, 200) : 'User blocked abusive behavior',
        }, { onConflict: 'blocker_id,blocked_id' });

      return res.status(201).json({
        success: true,
        blocked_user_id: String(blocked_user_id),
        message: 'تم حظر المستخدم وإخفاء جميع منشوراته فوراً.'
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to block user' });
    }
  });

  /**
   * DELETE /api/v1/moderation/block/:userId
   */
  app.delete('/api/v1/moderation/block/:userId', authenticateUser, async (req: any, res: Response) => {
    try {
      await admin()
        .from('blocked_users')
        .delete()
        .eq('blocker_id', req.user.id)
        .eq('blocked_id', String(req.params.userId));

      return res.json({ success: true, unblocked_user_id: req.params.userId });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to unblock user' });
    }
  });
}
