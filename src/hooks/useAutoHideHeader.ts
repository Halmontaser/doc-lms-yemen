import { useState, useRef, useCallback, type UIEvent } from 'react';
import { postMessageToNative } from '../lib/mobileBridge';

/**
 * Shared scroll-direction tracker for mobile views.
 * Hides the top navigation bar while scrolling down and reveals it
 * immediately when scrolling up or near the top of the container.
 * When `syncNative` is enabled, notifies the Expo NativeHeader as well.
 */
export function useAutoHideHeader(enabled: boolean = true, syncNative: boolean = false) {
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const lastScrollTopRef = useRef(0);
  const lastVisibleRef = useRef(true);

  const updateVisibility = useCallback((visible: boolean) => {
    if (lastVisibleRef.current === visible) return;
    lastVisibleRef.current = visible;
    setIsHeaderVisible(visible);
    if (syncNative) {
      postMessageToNative({ type: 'HEADER_VISIBILITY', payload: { visible } });
    }
  }, [syncNative]);

  const handleScroll = useCallback((e: UIEvent<HTMLElement>) => {
    if (!enabled) return;
    const el = e.currentTarget;
    if (el.scrollHeight <= el.clientHeight + 24) return;

    const currentTop = Math.max(0, el.scrollTop);
    const delta = currentTop - lastScrollTopRef.current;

    if (currentTop <= 24) {
      updateVisibility(true);
      lastScrollTopRef.current = currentTop;
      return;
    }

    if (Math.abs(delta) < 24) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 12 && delta > 0) return;
    updateVisibility(delta < 0);
    lastScrollTopRef.current = currentTop;
  }, [enabled, updateVisibility]);

  const resetHeader = useCallback(() => {
    lastScrollTopRef.current = 0;
    updateVisibility(true);
  }, [updateVisibility]);

  return { isHeaderVisible, handleScroll, resetHeader };
}
