import { useState, useEffect } from 'react';
import { FeatureId, FeatureManifest } from './types';
import { 
  isFeatureEnabled, 
  getFeatureManifest, 
  setFeatureEnabled, 
  subscribeToFeatureChanges 
} from './featureManager';

export interface UseFeatureReturn {
  isEnabled: boolean;
  manifest?: FeatureManifest;
  setEnabled: (enabled: boolean) => void;
  toggle: () => void;
}

export const useFeature = (featureId: FeatureId): UseFeatureReturn => {
  const [enabled, setEnabledState] = useState<boolean>(() => isFeatureEnabled(featureId));
  const manifest = getFeatureManifest(featureId);

  useEffect(() => {
    // Sync initial
    setEnabledState(isFeatureEnabled(featureId));

    // Listen to changes
    const unsubscribe = subscribeToFeatureChanges((changedId, newStatus) => {
      if (changedId === featureId) {
        setEnabledState(newStatus);
      }
    });

    return unsubscribe;
  }, [featureId]);

  const setEnabled = (val: boolean) => {
    setFeatureEnabled(featureId, val);
    setEnabledState(val);
  };

  const toggle = () => {
    setEnabled(!enabled);
  };

  return {
    isEnabled: enabled,
    manifest,
    setEnabled,
    toggle
  };
};
