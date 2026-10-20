import { registerFeatureManifest } from './core/featureManager';
import { StudyPartyManifest } from './study-party/manifest';
import { SocialHubManifest } from './social-hub/manifest';
import { ChatManifest } from './chat/manifest';

// Auto-register built-in feature plugins
registerFeatureManifest(StudyPartyManifest);
registerFeatureManifest(SocialHubManifest);
registerFeatureManifest(ChatManifest);

export * from './core';
export * from './study-party';
export * from './social-hub';
export * from './chat';
