import { registerFeatureManifest } from './core/featureManager';
import { StudentTrackingManifest } from './student-tracking/manifest';
import { StudyPartyManifest } from './study-party/manifest';
import { SocialHubManifest } from './social-hub/manifest';
import { ChatManifest } from './chat/manifest';

// Auto-register built-in feature plugins
registerFeatureManifest(StudentTrackingManifest);
registerFeatureManifest(StudyPartyManifest);
registerFeatureManifest(SocialHubManifest);
registerFeatureManifest(ChatManifest);

export * from './core';
export * from './student-tracking';
export * from './study-party';
export * from './social-hub';
export * from './chat';
