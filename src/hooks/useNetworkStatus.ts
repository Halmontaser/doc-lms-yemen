import { useState, useEffect, useCallback } from 'react';

export function getIsOnlineNow(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof (window as any).__LMS_IS_CONNECTED__ === 'boolean') {
    return (window as any).__LMS_IS_CONNECTED__ && (typeof navigator === 'undefined' || navigator.onLine !== false);
  }
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export function useNetworkStatus(): {
  isOnline: boolean;
  wasOffline: boolean;
  resetWasOffline: () => void;
} {
  const [isOnline, setIsOnline] = useState<boolean>(getIsOnlineNow);
  const [wasOffline, setWasOffline] = useState<boolean>(() => !getIsOnlineNow());

  useEffect(() => {
    const sync = () => {
      const online = getIsOnlineNow();
      setIsOnline(online);
      if (!online) setWasOffline(true);
    };
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    window.addEventListener('lms:connectivity-change', sync as EventListener);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
      window.removeEventListener('lms:connectivity-change', sync as EventListener);
    };
  }, []);

  const resetWasOffline = useCallback(() => setWasOffline(false), []);

  return { isOnline, wasOffline, resetWasOffline };
}

export function useIsOnline(): boolean {
  return useNetworkStatus().isOnline;
}
