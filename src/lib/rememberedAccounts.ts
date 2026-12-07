import { removeRememberedAccountFromNative, syncRememberedAccountToNative } from './mobileBridge';

export interface RememberedAccount {
  identifier: string;
  fullName?: string | null;
  role?: string | null;
  grade?: string | null;
  lastProvider?: 'password' | 'google' | string;
  updatedAt: number;
}

const REMEMBERED_ACCOUNTS_KEY = 'lms_remembered_accounts_v1';
const SIGNUP_DRAFT_KEY = 'lms_signup_draft_v1';
const MAX_REMEMBERED_ACCOUNTS = 3;

export function getRememberedAccounts(): RememberedAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(REMEMBERED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function mergeRememberedAccounts(incoming: RememberedAccount[]): RememberedAccount[] {
  const existing = getRememberedAccounts();
  const byId = new Map<string, RememberedAccount>();
  for (const item of [...existing, ...incoming]) {
    if (!item?.identifier) continue;
    const key = item.identifier.trim().toLowerCase();
    const prev = byId.get(key);
    if (!prev || (item.updatedAt || 0) >= (prev.updatedAt || 0)) {
      byId.set(key, { ...item, identifier: item.identifier.trim() });
    }
  }
  const merged = Array.from(byId.values())
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, MAX_REMEMBERED_ACCOUNTS);
  try {
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(merged));
  } catch {}
  return merged;
}

export function saveRememberedAccount(
  account: Omit<RememberedAccount, 'updatedAt'>,
  syncToNative = true
): RememberedAccount[] {
  const cleanIdentifier = String(account.identifier || '').trim();
  if (!cleanIdentifier) return getRememberedAccounts();

  const existing = getRememberedAccounts();
  const filtered = existing.filter(
    (item) => item.identifier.toLowerCase() !== cleanIdentifier.toLowerCase()
  );
  const next: RememberedAccount[] = [
    {
      identifier: cleanIdentifier,
      fullName: account.fullName || null,
      role: account.role || null,
      grade: account.grade || null,
      lastProvider: account.lastProvider || 'password',
      updatedAt: Date.now(),
    },
    ...filtered,
  ].slice(0, MAX_REMEMBERED_ACCOUNTS);

  try {
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {}

  if (syncToNative) {
    syncRememberedAccountToNative({
      identifier: cleanIdentifier,
      fullName: account.fullName,
      role: account.role,
      grade: account.grade,
      lastProvider: account.lastProvider,
    });
  }

  return next;
}

export function removeRememberedAccount(identifier: string): RememberedAccount[] {
  const clean = String(identifier || '').trim().toLowerCase();
  const next = getRememberedAccounts().filter(
    (item) => item.identifier.toLowerCase() !== clean
  );
  try {
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {}
  removeRememberedAccountFromNative(identifier);
  return next;
}

export interface SignupDraft {
  fullName?: string;
  role?: 'student' | 'parent' | 'teacher';
  email?: string;
  studentGrade?: string;
  specialization?: string;
  governorate?: string;
  schoolName?: string;
  whatsappNumber?: string;
}

export function loadSignupDraft(): SignupDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SIGNUP_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as SignupDraft) : null;
  } catch {
    return null;
  }
}

export function saveSignupDraft(draft: SignupDraft): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify(draft));
  } catch {}
}

export function clearSignupDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SIGNUP_DRAFT_KEY);
  } catch {}
}
