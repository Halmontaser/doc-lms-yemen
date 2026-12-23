export type AiJobType = 'exam' | 'classroom' | 'lesson_plan' | 'class_mgmt';

export async function createAiJob(
  admin: any,
  userId: string,
  jobType: AiJobType,
  input: Record<string, any>
): Promise<{ id: string | null }> {
  if (!admin || typeof admin.from !== 'function') {
    return { id: null };
  }
  const { data, error } = await admin
    .from('ai_jobs')
    .insert({
      user_id: userId,
      job_type: jobType,
      status: 'running',
      input,
    })
    .select('id')
    .maybeSingle();
  if (error || !data?.id) {
    if (error) console.error('[AI Jobs] createAiJob failed:', error.message || error);
    return { id: null };
  }
  return { id: String(data.id) };
}

export async function completeAiJob(
  admin: any,
  jobId: string | null,
  status: 'succeeded' | 'failed',
  payload: { result?: any; usage?: Record<string, any>; error?: string }
): Promise<void> {
  if (!jobId || !admin || typeof admin.from !== 'function') return;
  const { error } = await admin
    .from('ai_jobs')
    .update({
      status,
      result: payload.result ?? null,
      usage: payload.usage ?? {},
      error: payload.error ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
  if (error) {
    console.error('[AI Jobs] completeAiJob failed:', error.message || error);
  }
}

export async function getAiJob(admin: any, userId: string, jobId: string) {
  if (!admin || typeof admin.from !== 'function') return null;
  const { data } = await admin
    .from('ai_jobs')
    .select('id, user_id, job_type, status, result, usage, error, created_at, updated_at')
    .eq('id', jobId)
    .eq('user_id', userId)
    .maybeSingle();
  return data || null;
}
