import { registerFeatureManifest } from './core/featureManager';
import { StudyPartyManifest } from './study-party/manifest';
import { SocialHubManifest } from './social-hub/manifest';

// Auto-register built-in feature plugins
registerFeatureManifest(StudyPartyManifest);
registerFeatureManifest(SocialHubManifest);

export * from './core';
export * from './study-party';
export * from './social-hub';
