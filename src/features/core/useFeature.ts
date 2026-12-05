import { FeatureId, FeatureManifest } from './types';
import { getFeatureManifest } from './featureManager';
import { useFeatureAccess } from './useFeatureAccess';

export interface UseFeatureReturn {
  isEnabled: boolean;
  manifest?: FeatureManifest;
  setEnabled: (enabled: boolean) => void;
  toggle: () => void;
}

export const useFeature = (featureId: FeatureId): UseFeatureReturn => {
  const { isEnabled, setEnabled } = useFeatureAccess(featureId);
  const manifest = getFeatureManifest(featureId);

  const toggle = () => {
    setEnabled(!isEnabled);
  };

  return {
    isEnabled,
    manifest,
    setEnabled,
    toggle,
  };
};
