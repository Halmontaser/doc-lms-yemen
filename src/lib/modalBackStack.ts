import { useEffect, useId, useRef } from 'react';
import { notifyModalStateToNative } from './mobileBridge';

interface ModalBackEntry {
  id: string;
  closeFn: () => void;
  closeOnEscape: boolean;
}

export interface UseModalBackHandlerOptions {
  closeOnEscape?: boolean;
}

const modalBackStack: ModalBackEntry[] = [];
let listenersRegistered = false;

function syncModalCount(): void {
  notifyModalStateToNative(modalBackStack.length);
}

function isElementVisible(el: HTMLElement): boolean {
  if (typeof window === 'undefined' || !window.getComputedStyle) return true;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

function triggerDomFallbackDialogClose(): boolean {
  if (typeof document === 'undefined') return false;
  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')
  ).filter(isElementVisible);

  const topDialog = dialogs[dialogs.length - 1];
  if (!topDialog) return false;

  const closeBtn = topDialog.querySelector<HTMLElement>(
    'button[data-modal-close], button[aria-label*="إغلاق"], button[aria-label*="Close"], button[aria-label*="close"], button[title*="إغلاق"]'
  );
  if (closeBtn) {
    closeBtn.click();
    return true;
  }
  return false;
}

function invokeTopModalBackHandler(fromEscape: boolean): boolean {
  if (modalBackStack.length > 0) {
    const top = modalBackStack[modalBackStack.length - 1];
    if (fromEscape && !top.closeOnEscape) {
      return false;
    }
    top.closeFn();
    return true;
  }
  return triggerDomFallbackDialogClose();
}

function ensureGlobalListeners(): void {
  if (listenersRegistered) return;
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  listenersRegistered = true;

  window.addEventListener('message', (event: MessageEvent) => {
    try {
      const raw = event?.data;
      const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (data && data.type === 'NATIVE_BACK_PRESSED') {
        invokeTopModalBackHandler(false);
      }
    } catch {
      // Ignore malformed postMessage payloads from unrelated frames
    }
  });

  window.addEventListener('lms:native-back-press', () => {
    invokeTopModalBackHandler(false);
  });

  window.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (invokeTopModalBackHandler(true)) {
      event.preventDefault();
      if (typeof event.stopImmediatePropagation === 'function') {
        event.stopImmediatePropagation();
      }
    }
  });
}

ensureGlobalListeners();

/**
 * Registers a modal/sheet/dialog back handler onto the global LIFO stack.
 * Returns an idempotent cleanup function that removes this registration.
 */
export function pushModalBackHandler(
  id: string,
  closeFn: () => void,
  options?: UseModalBackHandlerOptions
): () => void {
  ensureGlobalListeners();

  // Deduplicate existing entry with the same id so re-registration moves it to the top
  const existingIdx = modalBackStack.findIndex((entry) => entry.id === id);
  if (existingIdx !== -1) {
    modalBackStack.splice(existingIdx, 1);
  }

  const entry: ModalBackEntry = {
    id,
    closeFn,
    closeOnEscape: options?.closeOnEscape !== false,
  };
  modalBackStack.push(entry);
  syncModalCount();

  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    const idx = modalBackStack.indexOf(entry);
    if (idx !== -1) {
      modalBackStack.splice(idx, 1);
      syncModalCount();
    }
  };
}

/**
 * Invokes the topmost registered LIFO back handler (or falls back to visible modal close button).
 */
export function triggerTopModalBackHandler(): boolean {
  return invokeTopModalBackHandler(false);
}

/**
 * Returns the number of currently registered open modal/sheet handlers.
 */
export function getOpenModalCount(): number {
  return modalBackStack.length;
}

/**
 * React hook that pushes/pops an overlay's close handler on the global LIFO back stack.
 * Safe in SSR and Node test environments (no-ops when DOM effects do not run).
 */
export function useModalBackHandler(
  isOpen: boolean,
  onClose: () => void,
  idPrefix = 'modal',
  options?: UseModalBackHandlerOptions
): void {
  const reactId = useId();
  const handlerId = `${idPrefix}:${reactId}`;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closeOnEscape = options?.closeOnEscape !== false;

  useEffect(() => {
    if (!isOpen) return;
    return pushModalBackHandler(
      handlerId,
      () => {
        onCloseRef.current();
      },
      { closeOnEscape }
    );
  }, [isOpen, handlerId, closeOnEscape]);
}
