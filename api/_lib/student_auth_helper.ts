import { createClient } from '@supabase/supabase-js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

/**
 * Normalizes login identifiers typed in Arabic keyboards or copied from WhatsApp
 * (converts Arabic/Persian digits to ASCII and replaces typographic dashes).
 */
export function normalizeLoginIdentifier(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch)
    .replace(/[–—−]/g, '-')
    .replace(/\s+/g, ' ');
}

export function buildPhoneLookupVariants(cleanDigits: string): string[] {
  const variants = new Set<string>();
  if (!cleanDigits) return [];
  variants.add(cleanDigits);
  if (cleanDigits.startsWith('00967')) {
    const local = cleanDigits.slice(5);
    if (local) {
      variants.add(local);
      variants.add(`0${local}`);
      variants.add(`967${local}`);
    }
  } else if (cleanDigits.startsWith('967') && cleanDigits.length > 9) {
    const local = cleanDigits.slice(3);
    variants.add(local);
    variants.add(`0${local}`);
  } else if (cleanDigits.startsWith('0') && cleanDigits.length >= 9) {
    const local = cleanDigits.slice(1);
    variants.add(local);
    variants.add(`967${local}`);
  } else if (cleanDigits.length >= 7 && cleanDigits.length <= 9) {
    variants.add(`967${cleanDigits}`);
    variants.add(`0${cleanDigits}`);
  }
  return Array.from(variants);
}

export function buildHeuristicEmailCandidates(normalizedIdentifier: string): string[] {
  const candidates: string[] = [];
  const trimmed = normalizedIdentifier.trim();
  if (!trimmed) return candidates;

  if (trimmed.includes('@')) {
    candidates.push(trimmed.toLowerCase());
    return candidates;
  }

  const lower = trimmed.toLowerCase();
  const compact = lower.replace(/\s+/g, '');

  if (lower.startsWith('sup_')) {
    candidates.push(`${compact}@moe.lms-yemen.com`);
  } else if (trimmed.toUpperCase().startsWith('MOE-SUP') || trimmed.toUpperCase().startsWith('SUP-')) {
    candidates.push('sup_phy_official@moe.lms-yemen.com');
  }

  const hasLetters = /[a-zA-Z]/.test(trimmed);
  const digitsOnly = trimmed.replace(/[^\d]/g, '');

  if (!hasLetters && /^\d{7,14}$/.test(digitsOnly)) {
    for (const v of buildPhoneLookupVariants(digitsOnly)) {
      candidates.push(`parent_${v}@lms-yemen.com`);
    }
    candidates.push(`${digitsOnly}@nexus-internal.com`);
  } else {
    candidates.push(`${compact}@nexus-internal.com`);
  }

  return Array.from(new Set(candidates));
}

export async function resolveCandidateEmailsForLogin(
  adminClient: any,
  rawIdentifier: string
): Promise<{
  emails: string[];
  displayIdentifier: string;
  matchedUserIds: string[];
}> {
  const normalized = normalizeLoginIdentifier(rawIdentifier);
  if (!normalized) {
    return { emails: [], displayIdentifier: '', matchedUserIds: [] };
  }

  if (normalized.includes('@')) {
    return {
      emails: [normalized.toLowerCase()],
      displayIdentifier: normalized.toLowerCase(),
      matchedUserIds: [],
    };
  }

  const emailSet = new Set<string>();
  const matchedProfiles: Array<{ id: string; custom_id?: string | null; username?: string | null; role?: string | null }> = [];
  const compact = normalized.replace(/\s+/g, '');
  const hasLetters = /[a-zA-Z]/.test(compact);
  const digitsOnly = compact.replace(/[^\d]/g, '');

  try {
    const queries: Promise<any>[] = [
      adminClient
        .from('profiles')
        .select('id, custom_id, username, role, phone')
        .ilike('custom_id', compact)
        .limit(3),
      adminClient
        .from('profiles')
        .select('id, custom_id, username, role, phone')
        .ilike('username', compact)
        .limit(3),
    ];

    if (!hasLetters && digitsOnly.length >= 6 && digitsOnly.length <= 14) {
      const phoneVariants = buildPhoneLookupVariants(digitsOnly);
      if (phoneVariants.length > 0) {
        queries.push(
          adminClient
            .from('profiles')
            .select('id, custom_id, username, role, phone')
            .in('phone', phoneVariants)
            .limit(5)
        );
      }
    }

    const results = await Promise.all(queries);
    const seenIds = new Set<string>();
    for (const res of results) {
      for (const row of res?.data || []) {
        if (row?.id && !seenIds.has(row.id)) {
          seenIds.add(row.id);
          matchedProfiles.push(row);
        }
      }
    }

    for (const prof of matchedProfiles) {
      try {
        const { data: userRes } = await adminClient.auth.admin.getUserById(prof.id);
        const userObj = userRes?.user;
        if (userObj?.email) {
          emailSet.add(String(userObj.email).toLowerCase());
          // Ensure internal generated accounts are always email-confirmed so password login works
          if (!userObj.email_confirmed_at && String(userObj.email).endsWith('@nexus-internal.com')) {
            await adminClient.auth.admin.updateUserById(prof.id, { email_confirm: true });
          }
        }
      } catch {
        // Ignore single lookup failure and continue checking other matches/fallbacks
      }
    }
  } catch {
    // Fall back to deterministic email candidates when profile lookup is unavailable
  }

  for (const fallbackEmail of buildHeuristicEmailCandidates(compact)) {
    emailSet.add(fallbackEmail);
  }

  const primaryProfile = matchedProfiles[0];
  const displayIdentifier =
    primaryProfile?.custom_id || primaryProfile?.username || compact;

  return {
    emails: Array.from(emailSet),
    displayIdentifier,
    matchedUserIds: matchedProfiles.map((p) => p.id),
  };
}

export async function signInWithIdentifier(params: {
  adminClient: any;
  supabaseUrl: string;
  supabaseAnonKey: string;
  identifier: string;
  password: string;
  authClient?: any;
}): Promise<{
  session: any;
  user: any;
  identifier: string;
} | null> {
  const { adminClient, supabaseUrl, supabaseAnonKey, identifier, password } = params;
  const resolved = await resolveCandidateEmailsForLogin(adminClient, identifier);
  if (resolved.emails.length === 0) return null;

  const client =
    params.authClient ||
    createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

  for (const candidateEmail of resolved.emails) {
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: candidateEmail,
        password,
      });
      if (!error && data?.session && data?.user) {
        return {
          session: data.session,
          user: data.user,
          identifier: resolved.displayIdentifier,
        };
      }
    } catch {
      // Try next resolved candidate email
    }
  }

  return null;
}

export async function isAuthorizedParentUser(adminClient: any, reqUser: any): Promise<boolean> {
  const userId = reqUser?.id;
  if (!userId) return false;
  if (reqUser?.user_metadata?.role === 'parent' || reqUser?.role === 'parent') {
    return true;
  }

  const [{ data: profile }, { data: membership }] = await Promise.all([
    adminClient.from('profiles').select('role').eq('id', userId).maybeSingle(),
    adminClient.from('memberships').select('role').eq('user_id', userId).eq('role', 'parent').limit(1).maybeSingle(),
  ]);

  return profile?.role === 'parent' || membership?.role === 'parent';
}

export async function createParentStudentAccount(adminClient: any, callerUser: any, body: any) {
  const { password, fullName, grade, phone, whatsapp, city, schoolName, tenantId, username } = body || {};
  const parentId = callerUser?.id;

  const isParentCaller = await isAuthorizedParentUser(adminClient, callerUser);
  if (!isParentCaller) {
    const err: any = new Error('Unauthorized: Only parents can create student accounts');
    err.statusCode = 403;
    throw err;
  }

  const cleanFullName = String(fullName || '').trim();
  if (cleanFullName.length < 2) {
    const err: any = new Error('اسم الطالب الكامل مطلوب (حرفان على الأقل)');
    err.statusCode = 400;
    throw err;
  }

  const cleanPassword = String(password || '').trim();
  if (cleanPassword.length < 6) {
    const err: any = new Error('كلمة المرور مطلوبة (6 أحرف أو أرقام على الأقل)');
    err.statusCode = 400;
    throw err;
  }

  // Resolve target tenant first (explicit tenantId -> parent membership -> general tenant)
  let resolvedTenantId: string | null = tenantId && UUID_RE.test(String(tenantId)) ? String(tenantId) : null;
  if (!resolvedTenantId) {
    const { data: parentMem } = await adminClient
      .from('memberships')
      .select('tenant_id')
      .eq('user_id', parentId)
      .limit(1)
      .maybeSingle();
    resolvedTenantId = parentMem?.tenant_id || null;
  }
  if (!resolvedTenantId) {
    const { data: generalTenant } = await adminClient
      .from('tenants')
      .select('id')
      .eq('slug', 'general')
      .maybeSingle();
    resolvedTenantId = generalTenant?.id || null;
  }

  // Create user in Supabase Auth with unique temp email; then finalize with generated custom_id
  const cleanOptionalUsername = normalizeLoginIdentifier(username || '').replace(/\s+/g, '');
  const tempAlias = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
    email: `${tempAlias}@nexus-internal.com`,
    password: cleanPassword,
    email_confirm: true,
    user_metadata: {
      full_name: cleanFullName,
      ...(cleanOptionalUsername ? { username: cleanOptionalUsername } : {}),
      role: 'student',
      created_by_parent: parentId,
    },
  });

  if (authError || !authData?.user?.id) {
    throw authError || new Error('فشل إنشاء مستخدم الطالب في نظام المصادقة');
  }

  const studentId = authData.user.id;

  const { error: upsertError } = await adminClient
    .from('profiles')
    .upsert(
      {
        id: studentId,
        full_name: cleanFullName,
        role: 'student',
        grade: grade || '10',
        phone: phone ? String(phone).trim() : null,
        whatsapp: whatsapp ? String(whatsapp).trim() : phone ? String(phone).trim() : null,
        city: city ? String(city).trim() : null,
        school_name: schoolName ? String(schoolName).trim() : null,
        parent_id: parentId,
      },
      { onConflict: 'id' }
    );

  if (upsertError) {
    throw upsertError;
  }

  if (resolvedTenantId) {
    const { error: membershipErr } = await adminClient
      .from('memberships')
      .upsert(
        [
          {
            user_id: studentId,
            tenant_id: resolvedTenantId,
            role: 'student',
          },
        ],
        { onConflict: 'user_id,tenant_id', ignoreDuplicates: true }
      );
    if (membershipErr) {
      throw membershipErr;
    }
  }

  const { data: createdProfile } = await adminClient
    .from('profiles')
    .select('custom_id, username')
    .eq('id', studentId)
    .maybeSingle();

  const mainUsername =
    createdProfile?.custom_id ||
    cleanOptionalUsername ||
    `STU-${(resolvedTenantId || studentId).slice(0, 4).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const { error: profileUpdateErr } = await adminClient
    .from('profiles')
    .update({
      username: mainUsername,
      custom_id: mainUsername,
      parent_id: parentId,
      role: 'student',
    })
    .eq('id', studentId);

  if (profileUpdateErr) {
    throw profileUpdateErr;
  }

  const authEmail = `${mainUsername.toLowerCase()}@nexus-internal.com`;
  const { error: updateAuthErr } = await adminClient.auth.admin.updateUserById(studentId, {
    email: authEmail,
    email_confirm: true,
    user_metadata: {
      full_name: cleanFullName,
      username: mainUsername,
      custom_id: mainUsername,
      role: 'student',
      created_by_parent: parentId,
    },
  });

  if (updateAuthErr) {
    throw updateAuthErr;
  }

  const { data: existingLink } = await adminClient
    .from('parent_student')
    .select('id')
    .eq('parent_id', parentId)
    .eq('student_id', studentId)
    .maybeSingle();

  if (!existingLink) {
    const { error: linkErr } = await adminClient
      .from('parent_student')
      .insert([
        {
          parent_id: parentId,
          student_id: studentId,
          tenant_id: resolvedTenantId || null,
          whatsapp_phone: whatsapp || phone || null,
        },
      ]);
    if (linkErr) {
      throw linkErr;
    }
  }

  if (resolvedTenantId) {
    try {
      await adminClient.rpc('create_notification', {
        p_tenant_id: resolvedTenantId,
        p_user_id: studentId,
        p_title: 'مرحباً بك في المنصة!',
        p_message: `تم إنشاء حسابك (${mainUsername}) بواسطة ولي أمرك.`,
        p_type: 'info',
      });
    } catch {
      // Non-blocking notification failure
    }
  }

  return {
    success: true,
    studentId,
    customId: mainUsername,
    accountCode: mainUsername,
    username: mainUsername,
    authEmail,
    fullName: cleanFullName,
    tenantId: resolvedTenantId,
  };
}
