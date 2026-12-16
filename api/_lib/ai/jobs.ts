export type AiJobType = 'exam' | 'classroom' | 'lesson_plan' | 'class_mgmt';

export async function createAiJob(
  admin: any,
  userId: string,
  jobType: AiJobType,
  input: Record<string, any>
): Promise<{ id: string }> {
  if (!admin || typeof admin.from !== 'function') {
    return { id: `job-${Date.now()}` };
  }
  const { data } = await admin
    .from('ai_jobs')
    .insert({
      user_id: userId,
      job_type: jobType,
      status: 'running',
      input,
    })
    .select('id')
    .maybeSingle();
  return { id: String(data?.id || `job-${Date.now()}`) };
}

export async function completeAiJob(
  admin: any,
  jobId: string,
  status: 'succeeded' | 'failed',
  payload: { result?: any; usage?: Record<string, any>; error?: string }
): Promise<void> {
  if (!admin || typeof admin.from !== 'function') return;
  await admin
    .from('ai_jobs')
    .update({
      status,
      result: payload.result ?? null,
      usage: payload.usage ?? {},
      error: payload.error ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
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
