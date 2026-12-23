export interface BktState {
  pMastery: number;
  pLearn: number;
  pGuess: number;
  pSlip: number;
  attempts: number;
  misconceptionTags: Record<string, number>;
}

export interface SkillMasteryRow {
  skill_code: string;
  p_mastery: number;
  attempts?: number;
  p_learn?: number;
  p_guess?: number;
  p_slip?: number;
  misconception_tags?: Record<string, number>;
}

export function defaultBktState(): BktState {
  return {
    pMastery: 0.15,
    pLearn: 0.25,
    pGuess: 0.25,
    pSlip: 0.10,
    attempts: 0,
    misconceptionTags: {},
  };
}

/**
 * Bayesian Knowledge Tracing posterior update + learning transition.
 */
export function updateBktMastery(
  state: BktState,
  isCorrect: boolean,
  misconceptionTag?: string
): BktState {
  const pL = Math.min(0.99, Math.max(0.01, state.pMastery));
  const pT = Math.min(0.95, Math.max(0.01, state.pLearn));
  const pG = Math.min(0.5, Math.max(0.01, state.pGuess));
  const pS = Math.min(0.5, Math.max(0.01, state.pSlip));

  let posterior: number;
  if (isCorrect) {
    const num = pL * (1 - pS);
    const den = num + (1 - pL) * pG;
    posterior = den > 0 ? num / den : pL;
  } else {
    const num = pL * pS;
    const den = num + (1 - pL) * (1 - pG);
    posterior = den > 0 ? num / den : pL;
  }

  const nextMastery = Math.min(0.99, Math.max(0.01, posterior + (1 - posterior) * pT));
  const nextTags = { ...(state.misconceptionTags || {}) };
  if (!isCorrect && misconceptionTag && misconceptionTag.trim()) {
    const tag = misconceptionTag.trim().slice(0, 64);
    nextTags[tag] = (nextTags[tag] || 0) + 1;
  }

  return {
    pMastery: Number(nextMastery.toFixed(4)),
    pLearn: pT,
    pGuess: pG,
    pSlip: pS,
    attempts: (state.attempts || 0) + 1,
    misconceptionTags: nextTags,
  };
}

export function selectNextMasteryObjective(skills: SkillMasteryRow[]): {
  action: 'probe' | 'practice' | 'assess' | 'review' | 'complete';
  skillCode: string | null;
} {
  if (!Array.isArray(skills) || skills.length === 0) {
    return { action: 'probe', skillCode: null };
  }

  const unmastered = skills
    .filter((s) => Number(s.p_mastery ?? 0) < 0.85)
    .sort((a, b) => Number(a.p_mastery ?? 0) - Number(b.p_mastery ?? 0));

  if (unmastered.length === 0) {
    return { action: 'complete', skillCode: skills[0].skill_code };
  }

  const target = unmastered[0];
  const p = Number(target.p_mastery ?? 0);
  const attempts = Number(target.attempts ?? 0);

  if (attempts === 0) return { action: 'probe', skillCode: target.skill_code };
  if (p < 0.6) return { action: 'practice', skillCode: target.skill_code };
  return { action: 'assess', skillCode: target.skill_code };
}

export async function upsertSkillMastery(
  admin: any,
  userId: string,
  courseSlug: string,
  skillCode: string,
  isCorrect: boolean,
  misconceptionTag?: string
): Promise<BktState> {
  let current = defaultBktState();
  if (admin && typeof admin.from === 'function') {
    const { data } = await admin
      .from('ai_skill_mastery')
      .select('p_mastery, p_learn, p_guess, p_slip, attempts, misconception_tags')
      .eq('user_id', userId)
      .eq('course_slug', courseSlug)
      .eq('skill_code', skillCode)
      .maybeSingle();

    if (data) {
      current = {
        pMastery: Number(data.p_mastery ?? 0.15),
        pLearn: Number(data.p_learn ?? 0.25),
        pGuess: Number(data.p_guess ?? 0.25),
        pSlip: Number(data.p_slip ?? 0.10),
        attempts: Number(data.attempts ?? 0),
        misconceptionTags: (data.misconception_tags && typeof data.misconception_tags === 'object')
          ? data.misconception_tags
          : {},
      };
    }
  }

  const next = updateBktMastery(current, isCorrect, misconceptionTag);
  if (admin && typeof admin.from === 'function') {
    await admin.from('ai_skill_mastery').upsert(
      {
        user_id: userId,
        course_slug: courseSlug,
        skill_code: skillCode,
        p_mastery: next.pMastery,
        p_learn: next.pLearn,
        p_guess: next.pGuess,
        p_slip: next.pSlip,
        attempts: next.attempts,
        misconception_tags: next.misconceptionTags,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,course_slug,skill_code' }
    );
  }
  return next;
}
