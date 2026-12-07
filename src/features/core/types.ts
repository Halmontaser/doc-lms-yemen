export type FeatureId =
  | 'student-tracking'
  | 'study-party'
  | 'social-hub'
  | 'chat'
  | 'contacts'
  | 'deeptutor'
  | 'classroom'
  | 'almotahib'
  | 'book-solutions'
  | 'flashcards'
  | (string & {});

export type FeatureAccessState = 'enabled' | 'locked' | 'hidden';

export type FeatureCategory = 'collaboration' | 'social' | 'gamification' | 'content' | 'ai' | 'analytics';

export type RedeemFeatureType =
  | 'lesson'
  | 'classroom'
  | 'almotahib'
  | 'book_answers'
  | 'deeptutor_unit';

export interface FeatureManifest {
  id: FeatureId;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  icon?: string;
  defaultEnabled: boolean;
  routes: string[];
  apiBase?: string;
  permissions?: string[];
  tags?: string[];
  category?: FeatureCategory;
}

/**
 * @deprecated Legacy binary feature state. Use FeatureAccessState & ResolvedFeature instead.
 */
export interface FeatureState {
  enabled: boolean;
  source: 'default' | 'env' | 'storage';
}

export type FeatureStateSource =
  | 'super_admin'
  | 'override'
  | 'plan'
  | 'global'
  | 'point_unlock'
  | 'default';

export interface ResolvedFeature {
  id: FeatureId;
  state: FeatureAccessState;
  stateSource?: FeatureStateSource;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  icon: string;
  category: FeatureCategory;
  unlockCost: number;
  requiresSubscription: boolean;
  isCore: boolean;
  sortOrder: number;
}

export type ResolvedFeaturesMap = Record<string, ResolvedFeature>;

export interface FeatureResolutionRequestContext {
  userId?: string | null;
  userRole?: string | null;
  tenantId?: string | null;
  planId?: string | null;
}

export interface FeatureEvaluationContext {
  userRole?: string | null;
  isPioneer?: boolean;
  isSubscribed?: boolean;
  isGracePeriodActive?: boolean;
  pointUnlockedFeatureIds?: string[];
  stateSource?: FeatureStateSource;
}

export type FeatureDecisionSource =
  | 'dev_override'
  | 'super_admin'
  | 'grace_period'
  | 'pioneer'
  | 'subscription'
  | 'server'
  | 'default';

export interface FeatureDecision {
  featureId: FeatureId;
  state: FeatureAccessState;
  serverState: FeatureAccessState;
  stateSource?: FeatureStateSource;
  isEnabled: boolean;
  isLocked: boolean;
  isHidden: boolean;
  feature: ResolvedFeature;
  unlockCost: number;
  requiresSubscription: boolean;
  redeemFeatureType?: RedeemFeatureType;
  source: FeatureDecisionSource;
}

export interface FeatureTransportAdapter {
  fetchResolved(
    context: FeatureResolutionRequestContext,
    force?: boolean
  ): Promise<ResolvedFeaturesMap>;
}

export interface FeatureStorageAdapter {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface FeatureEngine {
  buildScopeKey(ctx: FeatureResolutionRequestContext): string;
  resolveAll(ctx: FeatureResolutionRequestContext, force?: boolean): Promise<ResolvedFeaturesMap>;
  evaluate(
    featureId: FeatureId,
    features: ResolvedFeaturesMap,
    ctx: FeatureEvaluationContext,
    devOverride?: FeatureAccessState | null
  ): FeatureDecision;
  getCached(scopeKey?: string): ResolvedFeaturesMap;
  getActiveCached(): ResolvedFeaturesMap | null;
  invalidate(scopeKey?: string): void;
}
