export type FeatureId = 'study-party' | 'social-hub' | 'chat' | 'contacts' | (string & {});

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
  category?: 'collaboration' | 'social' | 'gamification' | 'content';
}

export interface FeatureState {
  enabled: boolean;
  source: 'default' | 'env' | 'storage';
}
