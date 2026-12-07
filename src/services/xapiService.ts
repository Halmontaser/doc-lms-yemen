import { supabase } from '../lib/supabase';
import { toApiUrl } from '../lib/apiConfig';
import { getIsOnlineNow } from '../hooks/useNetworkStatus';
import {
  buildXApiStatement,
  type BuildXApiInput,
} from '../features/student-tracking/xapiBuilder';
import { enqueueTrackingItem } from '../features/student-tracking/trackingQueueStorage';
import type { AssetSource, XApiTrackingStatement, XApiVerb } from '../features/student-tracking/types';

export interface XApiParams {
  activityId: string;
  activityType?: string;
  tenantId?: string;
  metadata?: Record<string, any>;
  isPublic?: boolean;
  clientStatementId?: string;
  sessionId?: string | null;
  connectivityMode?: 'online' | 'offline';
  assetSource?: AssetSource;
  courseSlug?: string;
  unitCode?: string;
  lessonCode?: string;
  occurredAt?: string;
  verbIri?: string;
  objectIri?: string;
  contextExtensions?: Record<string, any>;
}

export interface XApiEndParams extends XApiParams {
  success?: boolean;
  completion?: boolean;
  duration?: string;
  durationSeconds?: number;
}

export interface XApiScoreParams extends XApiParams {
  score: number;
  maxScore?: number;
}

export interface XApiStoreParams extends XApiParams {
  verb: XApiVerb | string;
}

class XApiLiteService {
  private async getSession() {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return session;
    } catch {
      return null;
    }
  }

  private async postXApi(endpoint: string, body: Record<string, any>, token?: string | null) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(toApiUrl(endpoint), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('Non-JSON response from xAPI endpoint');
    }
    return response.json();
  }

  private async queueStatementOffline(stmt: XApiTrackingStatement) {
    await enqueueTrackingItem({
      clientId: stmt.clientStatementId,
      kind: 'xapi_statement',
      payload: stmt,
      connectivityMode: stmt.connectivityMode,
      assetSource: stmt.assetSource,
      occurredAt: stmt.occurredAt,
    });
    return {
      success: true,
      queuedOffline: true,
      clientStatementId: stmt.clientStatementId,
      statement: stmt,
    };
  }

  async recordStatement(input: BuildXApiInput): Promise<{
    success: boolean;
    id?: string;
    queuedOffline?: boolean;
    clientStatementId: string;
    statement: XApiTrackingStatement;
  }> {
    const online = getIsOnlineNow();
    const stmt = buildXApiStatement({
      ...input,
      connectivityMode: input.connectivityMode || (online ? 'online' : 'offline'),
    });

    if (!online) {
      return this.queueStatementOffline(stmt);
    }

    const session = await this.getSession();
    if (!session) {
      return this.queueStatementOffline(stmt);
    }

    try {
      const res = await this.postXApi('/api/xapi/store', {
        activityId: stmt.activityId,
        verb: stmt.verb,
        activityType: stmt.activityType,
        tenantId: stmt.tenantId,
        metadata: stmt.metadata,
        isPublic: stmt.isPublic,
        clientStatementId: stmt.clientStatementId,
        sessionId: stmt.sessionId,
        connectivityMode: stmt.connectivityMode,
        assetSource: stmt.assetSource,
        occurredAt: stmt.occurredAt,
        verbIri: stmt.verbIri,
        objectIri: stmt.objectIri,
        contextExtensions: stmt.contextExtensions,
        score: stmt.score,
        maxScore: stmt.maxScore,
        success: stmt.success,
        completion: stmt.completion,
        duration: stmt.durationIso,
      }, session.access_token);

      return {
        success: true,
        id: res?.id,
        queuedOffline: false,
        clientStatementId: stmt.clientStatementId,
        statement: stmt,
      };
    } catch {
      return this.queueStatementOffline({
        ...stmt,
        connectivityMode: 'offline',
        queuedOffline: true,
      });
    }
  }

  async start(params: XApiParams) {
    return this.recordStatement({
      ...params,
      verb: 'start',
    });
  }

  async end(params: XApiEndParams) {
    return this.recordStatement({
      ...params,
      verb: 'end',
      completion: params.completion ?? true,
    });
  }

  async score(params: XApiScoreParams) {
    return this.recordStatement({
      ...params,
      verb: 'score',
      score: params.score,
      maxScore: params.maxScore ?? 100,
    });
  }

  async store(params: XApiStoreParams) {
    return this.recordStatement({
      ...params,
      verb: (params.verb as XApiVerb) || 'store',
    });
  }

  async getPublic(activityId?: string) {
    try {
      const url = activityId ? `/api/xapi/public?activityId=${encodeURIComponent(activityId)}` : '/api/xapi/public';
      const response = await fetch(toApiUrl(url));
      if (!response.ok) {
        return { success: true, statements: [] };
      }
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        return { success: true, statements: [] };
      }
      return response.json();
    } catch (err) {
      console.warn('XApi getPublic failed:', err);
      return { success: true, statements: [] };
    }
  }
}

export const xapiLite = new XApiLiteService();
