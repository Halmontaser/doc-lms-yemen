import { FeatureId, FeatureManifest } from './types';
import { FEATURES_CONFIG } from './features.config';
import { getActiveCachedFeatures, readDevFeatureOverride } from './featureController';

// In-memory manifests registry
const manifestsRegistry = new Map<FeatureId, FeatureManifest>();

// Event listeners for feature state changes
type FeatureChangeListener = (featureId: FeatureId, enabled: boolean) => void;
const listeners = new Set<FeatureChangeListener>();

export const registerFeatureManifest = (manifest: FeatureManifest): void => {
  manifestsRegistry.set(manifest.id, manifest);
};

export const getFeatureManifest = (featureId: FeatureId): FeatureManifest | undefined => {
  return manifestsRegistry.get(featureId);
};

export const getAllFeatures = (): FeatureManifest[] => {
  return Array.from(manifestsRegistry.values());
};

/**
 * Checks if a feature is currently enabled.
 * Priority order:
 * 1. LocalStorage override (e.g. for testing / runtime toggles)
 * 2. Active server-resolved features cache (from featureController)
 * 3. Environment variables (e.g. import.meta.env.VITE_FEATURE_STUDY_PARTY or process.env)
 * 4. Default feature config setting
 */
export const isFeatureEnabled = (featureId: FeatureId): boolean => {
  // 1. Check LocalStorage dev override if running in browser
  const devOverride = readDevFeatureOverride(featureId);
  if (devOverride !== null) {
    return devOverride === 'enabled';
  }

  // 2. Check server-resolved cache (if fresh)
  const cached = getActiveCachedFeatures();
  if (cached) {
    const mappedId = featureId === 'contacts' && !cached['contacts'] ? 'chat' : featureId;
    if (cached[mappedId]) {
      return cached[mappedId].state === 'enabled';
    }
  }

  // 3. Check Environment variable
  const config = FEATURES_CONFIG[featureId];
  if (config?.envVar) {
    let envVal: string | undefined;
    if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
      envVal = (import.meta as any).env[config.envVar];
    } else if (typeof process !== 'undefined' && process.env) {
      envVal = process.env[config.envVar];
    }
    if (envVal !== undefined) {
      return envVal === 'true' || envVal === '1';
    }
  }

  // 3. Fallback to default
  if (config) {
    return config.defaultEnabled;
  }

  const manifest = manifestsRegistry.get(featureId);
  return manifest ? manifest.defaultEnabled : true;
};

/**
 * Sets a feature enabled state in localStorage for testing / admin toggling.
 */
export const setFeatureEnabled = (featureId: FeatureId, enabled: boolean): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(`lms_feature_${featureId}`, String(enabled));
  }
  // Notify listeners
  listeners.forEach(fn => fn(featureId, enabled));
};

/**
 * Resets a feature override back to default.
 */
export const resetFeatureOverride = (featureId: FeatureId): void => {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(`lms_feature_${featureId}`);
  }
  listeners.forEach(fn => fn(featureId, isFeatureEnabled(featureId)));
};

/**
 * Subscribes to feature changes.
 */
export const subscribeToFeatureChanges = (fn: FeatureChangeListener): (() => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
