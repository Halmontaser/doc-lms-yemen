import { useEffect, useState } from 'react';
import { getContentAccessToken } from '../services/contentProtectionService';

/**
 * Returns a short-lived content JWT for a subject, used to authenticate
 * iframe viewers (printed pages / html / classroom). Returns null when the
 * protection mode is off, so callers simply render the (existing) public URL.
 */
export function useContentToken(subjectCode?: string): string | null {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setToken(null);
    if (!subjectCode) return;
    getContentAccessToken([subjectCode])
      .then((t) => {
        if (active && t) setToken(t);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [subjectCode]);

  return token;
}
