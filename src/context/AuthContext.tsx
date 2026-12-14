import React, { createContext, useContext, useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, Profile, Membership, Tenant } from '../lib/supabase';
import { toApiUrl } from '../lib/apiConfig';
import { clearFeatureCache } from '../features/core/featureController';
import {
  clearNativeAuthSession,
  isMobileApp,
  onNativeMessage,
  requestNativeAuthRestore,
  syncAuthSessionToNative,
} from '../lib/mobileBridge';
import { getRememberedAccounts, mergeRememberedAccounts, saveRememberedAccount } from '../lib/rememberedAccounts';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  memberships: Membership[];
  activeTenant: Tenant | null;
  setActiveTenant: (tenant: Tenant | null) => void;
  enrollments: Record<string, boolean>;
  setEnrollments: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  progress: Record<string, boolean>;
  setProgress: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  loading: boolean;
  isGuest: boolean;
  loginAsGuest: (grade?: string) => void;
  exitGuestMode: () => void;
  signOut: () => Promise<void>;
  refreshData: () => Promise<void>;
  fetchEnrollments: (userId: string, tenantId: string) => Promise<void>;
}

// Zero hardcoded admin credentials - pure RBAC authorization via Supabase profiles & memberships
export const DEFAULT_ADMINS: string[] = [];
export const GUEST_USER_ID = 'guest-student-session';
export const GUEST_SESSION_KEY = 'lms_guest_session';
export const GENERAL_TENANT_ID = 'bf9c76f6-0d37-41ba-8a55-731270ad1af7';

export const CACHED_PROFILE_KEY = 'lms_cached_profile';
export const CACHED_MEMBERSHIPS_KEY = 'lms_cached_memberships';
export const CACHED_ACTIVE_TENANT_KEY = 'lms_cached_active_tenant';
export const CACHED_USER_KEY = 'lms_cached_user';

export function getCachedAuthState(): {
  cachedUser: User | null;
  cachedProfile: Profile | null;
  cachedMemberships: Membership[];
  cachedTenant: Tenant | null;
} {
  if (typeof window === 'undefined') {
    return { cachedUser: null, cachedProfile: null, cachedMemberships: [], cachedTenant: null };
  }
  try {
    const rawUser = localStorage.getItem(CACHED_USER_KEY);
    const rawProf = localStorage.getItem(CACHED_PROFILE_KEY);
    const rawMemb = localStorage.getItem(CACHED_MEMBERSHIPS_KEY);
    const rawTen = localStorage.getItem(CACHED_ACTIVE_TENANT_KEY);
    return {
      cachedUser: rawUser ? JSON.parse(rawUser) : null,
      cachedProfile: rawProf ? JSON.parse(rawProf) : null,
      cachedMemberships: rawMemb ? JSON.parse(rawMemb) : [],
      cachedTenant: rawTen ? JSON.parse(rawTen) : null,
    };
  } catch {
    return { cachedUser: null, cachedProfile: null, cachedMemberships: [], cachedTenant: null };
  }
}

export function saveCachedAuthState(user: User | null, profile: Profile | null, memberships: Membership[], tenant: Tenant | null) {
  if (typeof window === 'undefined') return;
  try {
    if (user && user.id !== GUEST_USER_ID) {
      localStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
    }
    if (profile && profile.id !== GUEST_USER_ID) {
      localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(profile));
    }
    if (memberships && memberships.length > 0) {
      localStorage.setItem(CACHED_MEMBERSHIPS_KEY, JSON.stringify(memberships));
    }
    if (tenant) {
      localStorage.setItem(CACHED_ACTIVE_TENANT_KEY, JSON.stringify(tenant));
    }
  } catch {}
}

export function clearCachedAuthState() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CACHED_USER_KEY);
    localStorage.removeItem(CACHED_PROFILE_KEY);
    localStorage.removeItem(CACHED_MEMBERSHIPS_KEY);
    localStorage.removeItem(CACHED_ACTIVE_TENANT_KEY);
  } catch {}
}

function createSyntheticGuestUser(grade: string = '10'): User {
  return {
    id: GUEST_USER_ID,
    app_metadata: { provider: 'guest' },
    user_metadata: {
      full_name: 'طالب زائر',
      role: 'student',
      is_guest: true,
      grade
    },
    aud: 'authenticated',
    created_at: new Date().toISOString(),
    email: 'guest@lms-yemen.local',
    phone: '',
    role: 'authenticated',
    updated_at: new Date().toISOString()
  } as User;
}

function createSyntheticGuestProfile(grade: string = '10'): Profile {
  return {
    id: GUEST_USER_ID,
    full_name: 'طالب زائر',
    username: 'guest_student',
    avatar_url: null,
    phone: null,
    whatsapp: null,
    role: 'student',
    grade,
    city: null,
    address: null,
    school_name: null,
    parent_id: null
  } as Profile;
}

export function createSyntheticGuestTenant(): Tenant {
  return {
    id: GENERAL_TENANT_ID,
    name: 'المنهج العام',
    slug: 'general',
    owner_id: 'guest-admin',
    created_at: '2024-01-01T00:00:00.000Z'
  };
}

export function createSyntheticGuestMembership(tenant: Tenant = createSyntheticGuestTenant()): Membership {
  return {
    id: 'guest-membership',
    user_id: GUEST_USER_ID,
    tenant_id: tenant.id,
    role: 'student',
    tenants: tenant
  };
}

function getStoredGuestSession(): { isGuest: boolean; grade: string } {
  try {
    if (typeof window === 'undefined') return { isGuest: false, grade: '10' };
    const raw = localStorage.getItem(GUEST_SESSION_KEY);
    if (!raw) return { isGuest: false, grade: '10' };
    const parsed = JSON.parse(raw);
    return { isGuest: true, grade: parsed.grade || '10' };
  } catch {
    return { isGuest: false, grade: '10' };
  }
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

function sameJsonRef<T>(prev: T, next: T): T {
  try {
    return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
  } catch {
    return next;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialGuest = getStoredGuestSession();
  const initialCached = !initialGuest.isGuest ? getCachedAuthState() : {
    cachedUser: null,
    cachedProfile: null,
    cachedMemberships: [],
    cachedTenant: null,
  };
  const hasStoredSupabaseToken =
    typeof window !== 'undefined' &&
    !initialGuest.isGuest &&
    (() => {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('sb-') && k.endsWith('-auth-token') && localStorage.getItem(k)) {
            return true;
          }
        }
      } catch {}
      return false;
    })();
  const canHydrateOptimistically = Boolean(hasStoredSupabaseToken && initialCached.cachedUser);

  const [isGuest, setIsGuest] = useState<boolean>(initialGuest.isGuest);
  const [user, setUser] = useState<User | null>(() =>
    initialGuest.isGuest
      ? createSyntheticGuestUser(initialGuest.grade)
      : canHydrateOptimistically
        ? initialCached.cachedUser
        : null
  );
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(() =>
    initialGuest.isGuest
      ? createSyntheticGuestProfile(initialGuest.grade)
      : canHydrateOptimistically
        ? initialCached.cachedProfile
        : null
  );
  const [activeTenant, setActiveTenant] = useState<Tenant | null>(() =>
    initialGuest.isGuest
      ? createSyntheticGuestTenant()
      : canHydrateOptimistically
        ? initialCached.cachedTenant
        : null
  );
  const [memberships, setMemberships] = useState<Membership[]>(() =>
    initialGuest.isGuest
      ? [createSyntheticGuestMembership()]
      : canHydrateOptimistically
        ? initialCached.cachedMemberships
        : []
  );
  const [enrollments, setEnrollments] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(!initialGuest.isGuest && !canHydrateOptimistically);
  const fetchingRef = useRef(false);
  const explicitSignOutRef = useRef(false);

  const refreshData = async () => {
    if (user) {
      await fetchUserData(user.id);
      if (activeTenant) {
        await fetchEnrollments(user.id, activeTenant.id);
      }
    }
  };

  const fetchEnrollments = async (userId: string, tenantId: string) => {
    try {
      // 1. Try Supabase Client directly (Zero Serverless Overhead)
      const [enrollRes, progressRes] = await Promise.all([
        supabase
          .from('enrollments')
          .select('course_id')
          .eq('user_id', userId)
          .eq('tenant_id', tenantId),
        supabase
          .from('user_progress')
          .select('lesson_id, status')
          .eq('user_id', userId)
      ]);

      if (!enrollRes.error && !progressRes.error) {
        const enrollMap: Record<string, boolean> = {};
        (enrollRes.data || []).forEach((e: any) => enrollMap[e.course_id] = true);
        setEnrollments(enrollMap);

        const progressMap: Record<string, boolean> = {};
        (progressRes.data || []).forEach((p: any) => progressMap[p.lesson_id] = p.status === 'completed');
        setProgress(progressMap);
        return;
      }

      // 2. Fallback to API if Supabase client returned an error
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const response = await fetch(toApiUrl(`/api/my-enrollments?tenantId=${tenantId}`), {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      if (!response.ok) return;

      const data = await response.json();
      if (data.success) {
        const enrollMap: Record<string, boolean> = {};
        data.enrollments.forEach((id: string) => enrollMap[id] = true);
        setEnrollments(enrollMap);

        const progressMap: Record<string, boolean> = {};
        data.progress.forEach((p: any) => progressMap[p.lesson_id] = p.status === 'completed');
        setProgress(progressMap);
      }
    } catch (err) {
      console.error('Error fetching enrollments:', err);
    }
  };

  useEffect(() => {
    if (user && user.id !== GUEST_USER_ID && activeTenant) {
      fetchEnrollments(user.id, activeTenant.id);

      const nonce = Math.random().toString(36).substring(7);
      // Real-time listener for enrollments
      const enrollmentSubscription = supabase
        .channel(`enrollment-changes_${user.id}_${nonce}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'enrollments',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            fetchEnrollments(user.id, activeTenant.id);
          }
        )
        .subscribe();
      
      // Real-time listener for progress
      const progressSubscription = supabase
        .channel(`progress-changes_${user.id}_${nonce}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'user_progress',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            fetchEnrollments(user.id, activeTenant.id);
          }
        )
        .subscribe();

      // Real-time listener for profile (XP/Points)
      const profileSubscription = supabase
        .channel(`profile-changes_${user.id}_${nonce}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'profiles',
            filter: `id=eq.${user.id}`
          },
          (payload) => {
            setProfile(payload.new as Profile);
          }
        )
        .subscribe();

      return () => {
        try { enrollmentSubscription.unsubscribe(); } catch (_) {}
        try { progressSubscription.unsubscribe(); } catch (_) {}
        try { profileSubscription.unsubscribe(); } catch (_) {}
        try { supabase.removeChannel(enrollmentSubscription); } catch (_) {}
        try { supabase.removeChannel(progressSubscription); } catch (_) {}
        try { supabase.removeChannel(profileSubscription); } catch (_) {}
      };
    }
  }, [user?.id, activeTenant?.id]);

  const loginAsGuest = (grade: string = '10') => {
    try {
      localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify({ grade, timestamp: Date.now() }));
    } catch (_) {}
    setIsGuest(true);
    const guestUser = createSyntheticGuestUser(grade);
    const guestProfile = createSyntheticGuestProfile(grade);
    const guestTenant = createSyntheticGuestTenant();
    const guestMembership = createSyntheticGuestMembership(guestTenant);
    setUser(guestUser);
    setProfile(guestProfile);
    setMemberships([guestMembership]);
    setActiveTenant(guestTenant);
    setLoading(false);
  };

  const exitGuestMode = () => {
    try {
      localStorage.removeItem(GUEST_SESSION_KEY);
    } catch (_) {}
    setIsGuest(false);
    setUser(null);
    setProfile(null);
    setMemberships([]);
    setActiveTenant(null);
    setEnrollments({});
    setProgress({});
  };

  useEffect(() => {
    let restoreResolved = false;

    const unsubRestore = onNativeMessage('NATIVE_AUTH_RESTORE', async (payload) => {
      if (Array.isArray(payload?.rememberedAccounts)) {
        mergeRememberedAccounts(payload.rememberedAccounts);
      }
      if (restoreResolved || explicitSignOutRef.current) return;
      if (payload?.accessToken && payload?.refreshToken) {
        try {
          const { data: current } = await supabase.auth.getSession();
          if (!current?.session) {
            const { error: setErr } = await supabase.auth.setSession({
              access_token: payload.accessToken,
              refresh_token: payload.refreshToken,
            });
            if (!setErr) {
              restoreResolved = true;
              return;
            }
          }
        } catch (err) {
          console.warn('[AuthContext] Native session restore fallback check:', err);
        }
      }
      // If offline or restore couldn't hit network, fall back to cached user if present
      const { cachedUser, cachedProfile, cachedMemberships, cachedTenant } = getCachedAuthState();
      if (cachedUser && payload?.accessToken) {
        setIsGuest(false);
        setUser(prev => (prev?.id === cachedUser.id ? prev : cachedUser));
        if (cachedProfile) setProfile(prev => sameJsonRef(prev, cachedProfile));
        if (cachedMemberships?.length) setMemberships(prev => sameJsonRef(prev, cachedMemberships));
        if (cachedTenant) setActiveTenant(prev => sameJsonRef(prev, cachedTenant));
        setLoading(false);
      }
    });

    if (isMobileApp()) {
      requestNativeAuthRestore();
    }

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth state change event:', event, 'Session:', !!session);
      
      if (session) {
        explicitSignOutRef.current = false;
        restoreResolved = true;
        setIsGuest(false);
        try { localStorage.removeItem(GUEST_SESSION_KEY); } catch (_) {}
        setSession(prev => (prev?.access_token === session?.access_token ? prev : session));
        setUser(prev => (prev?.id === session?.user?.id ? prev : session?.user ?? null));
        if (session.user) {
          try { localStorage.setItem(CACHED_USER_KEY, JSON.stringify(session.user)); } catch (_) {}
        }
        syncAuthSessionToNative({
          accessToken: session.access_token,
          refreshToken: session.refresh_token,
          expiresAt: session.expires_at,
          userId: session.user?.id,
          email: session.user?.email,
        });
      } else {
        const isOffline =
          (typeof navigator !== 'undefined' && !navigator.onLine) ||
          (typeof window !== 'undefined' && (window as any).__LMS_IS_CONNECTED__ === false);
        const { cachedUser, cachedProfile, cachedMemberships, cachedTenant } = getCachedAuthState();

        // Maintain cached user session if offline OR if transient startup/refresh failure occurs without explicit sign-out
        const shouldPreserveCached =
          Boolean(cachedUser) &&
          !explicitSignOutRef.current &&
          (isOffline || event !== 'SIGNED_OUT');
        if (shouldPreserveCached && cachedUser) {
          console.log('[AuthContext] Maintaining cached user session (offline or transient refresh)');
          setIsGuest(false);
          setUser(prev => (prev?.id === cachedUser.id ? prev : cachedUser));
          if (cachedProfile) setProfile(prev => sameJsonRef(prev, cachedProfile));
          if (cachedMemberships && cachedMemberships.length > 0) setMemberships(prev => sameJsonRef(prev, cachedMemberships));
          if (cachedTenant) setActiveTenant(prev => sameJsonRef(prev, cachedTenant));
          setLoading(false);
          return;
        }

        const storedGuest = typeof window !== 'undefined' ? localStorage.getItem(GUEST_SESSION_KEY) : null;
        if (storedGuest) {
          try {
            const parsed = JSON.parse(storedGuest);
            loginAsGuest(parsed.grade || '10');
            return;
          } catch (_) {}
        }
        setSession(null);
        setUser(null);
        setProfile(null);
        setMemberships([]);
        setActiveTenant(null);
        setIsGuest(false);
        setLoading(false);
      }
    });

    return () => {
      unsubRestore();
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (user && user.id !== GUEST_USER_ID) {
      fetchUserData(user.id);
    }
  }, [user?.id]);

  const fetchUserData = async (userId: string) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    console.log('Fetching user data for:', userId);
    try {
      const [profileRes, membershipRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        supabase.from('memberships').select('*, tenants(*)').eq('user_id', userId)
      ]);

      const profileRole = String(profileRes.data?.role || '').toLowerCase();
      const memRows = membershipRes.data || [];
      const isSuperAdmin =
        profileRole === 'super_admin' ||
        memRows.some((m) => String(m?.role || '').toLowerCase() === 'super_admin');
      const isSupervisor =
        profileRole === 'supervisor' ||
        (!!user?.email && user.email.startsWith('sup_') && user.email.endsWith('@moe.lms-yemen.com')) ||
        memRows.some((m) => String(m?.role || '').toLowerCase() === 'supervisor');
      const isParent =
        !isSuperAdmin &&
        !isSupervisor &&
        (profileRole === 'parent' || memRows.some((m) => String(m?.role || '').toLowerCase() === 'parent'));
      const initialRole = isSuperAdmin
        ? 'super_admin'
        : isSupervisor
          ? 'supervisor'
          : isParent
            ? 'parent'
            : profileRes.data?.role || 'student';

      let finalProfile: Profile | null = null;
      if (profileRes.data) {
        finalProfile = {
          ...profileRes.data,
          role: profileRes.data.role || initialRole
        };
        setProfile(prev => sameJsonRef(prev, finalProfile));
      } else if (user) {
        finalProfile = {
          id: userId,
          full_name: user.user_metadata?.full_name || user.email || 'User',
          username: user.user_metadata?.username || null,
          avatar_url: null,
          phone: null,
          whatsapp: null,
          role: initialRole,
          grade: user.user_metadata?.grade || null,
          city: null,
          address: null,
          school_name: null,
          parent_id: null,
        };
        setProfile(prev => sameJsonRef(prev, finalProfile));
      }
      let userMemberships = membershipRes.data || [];

      // Find General tenant membership
      let generalMembership = userMemberships.find(m => m.tenants?.slug === 'general');

      // Sync parent role in general tenant membership if detected as parent
      if (generalMembership && generalMembership.role === 'student' && isParent && !isSuperAdmin) {
        console.log('Syncing parent role in General tenant...');
        generalMembership.role = 'parent';
        supabase
          .from('memberships')
          .update({ role: 'parent' })
          .eq('id', generalMembership.id)
          .then();
      }

      // Auto-enroll in General tenant if not already a member
      if (!generalMembership) {
        console.log('General membership not found, checking for General tenant...');
        
        const { data: generalTenant, error: tenantError } = await supabase
          .from('tenants')
          .select('*')
          .eq('slug', 'general')
          .maybeSingle();

        if (tenantError) {
          console.error('Error finding General tenant:', tenantError);
        }

        if (generalTenant) {
          console.log('Enrolling user in General tenant...');
          const finalRole = initialRole;

          const { data: newMembership, error: enrollError } = await supabase
            .from('memberships')
            .insert([{ 
              user_id: userId, 
              tenant_id: generalTenant.id, 
              role: finalRole
            }])
            .select('*, tenants(*)')
            .maybeSingle();

          if (enrollError) {
            console.error('Error enrolling in General tenant:', enrollError);
          } else if (newMembership) {
            userMemberships = [...userMemberships, newMembership];
            generalMembership = newMembership;
          }
        } else {
          console.warn('General tenant not found. Please ensure it is created by an admin.');
        }
      }

      setMemberships(prev => sameJsonRef(prev, userMemberships));
      
      // Prefer General tenant as active if available
      const preferredTenant = userMemberships.find(m => m.tenants?.slug === 'general')?.tenants || userMemberships[0]?.tenants;
      if (preferredTenant) {
        setActiveTenant(prev => sameJsonRef(prev, preferredTenant));
        // Fetch enrollments in the background without blocking the initial UI load
        fetchEnrollments(userId, preferredTenant.id);
      }

      // Save latest verified state to offline cache
      saveCachedAuthState(user, finalProfile, userMemberships, preferredTenant || null);
      if (user?.email) {
        const provider = user.app_metadata?.provider === 'google' ? 'google' : 'password';
        const hasRecentAliasChip =
          user.email.endsWith('@lms.yemen') &&
          getRememberedAccounts().some((acc) => Date.now() - (acc.updatedAt || 0) < 30_000);
        if (!hasRecentAliasChip) {
          saveRememberedAccount({
            identifier: user.email,
            fullName: finalProfile?.full_name || user.user_metadata?.full_name || null,
            role: finalProfile?.role || initialRole,
            grade: finalProfile?.grade || null,
            lastProvider: provider,
          });
        }
      }
    } catch (error) {
      console.warn('Network issue in fetchUserData, attempting offline cache recovery:', error);
      const { cachedProfile, cachedMemberships, cachedTenant } = getCachedAuthState();
      if (cachedProfile) {
        setProfile(cachedProfile);
      }
      if (cachedMemberships && cachedMemberships.length > 0) {
        setMemberships(cachedMemberships);
      }
      if (cachedTenant) {
        setActiveTenant(cachedTenant);
      }
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  };

  const signOut = async () => {
    try {
      explicitSignOutRef.current = true;
      fetchingRef.current = false;
      try { localStorage.removeItem(GUEST_SESSION_KEY); } catch (_) {}
      setIsGuest(false);
      clearNativeAuthSession();
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("Error in supabase.auth.signOut():", err);
    } finally {
      setUser(null);
      setSession(null);
      setProfile(null);
      setMemberships([]);
      setActiveTenant(null);
      setEnrollments({});
      setProgress({});
      setIsGuest(false);
      clearCachedAuthState();
      clearFeatureCache();
      try {
        localStorage.removeItem(GUEST_SESSION_KEY);
        localStorage.removeItem('preferred_tenant_id');
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && (key.startsWith('sb-') || key.includes('supabase.auth'))) {
            localStorage.removeItem(key);
          }
        }
      } catch (_e) {}
    }
  };

  const contextValue = useMemo<AuthContextType>(() => ({
    user,
    session,
    profile,
    memberships,
    activeTenant,
    setActiveTenant,
    enrollments,
    setEnrollments,
    progress,
    setProgress,
    fetchEnrollments,
    loading,
    isGuest,
    loginAsGuest,
    exitGuestMode,
    signOut,
    refreshData,
  }), [
    user,
    session,
    profile,
    memberships,
    activeTenant,
    enrollments,
    progress,
    loading,
    isGuest,
  ]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useOptionalAuth = () => {
  return useContext(AuthContext) ?? null;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
