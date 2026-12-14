import { supabase } from '../lib/supabase';
import { toApiUrl } from '../lib/apiConfig';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionSource = 'official' | 'book' | 'teacher' | 'deeptutor';
export type QuestionType = 'mcq' | 'true_false' | 'short_answer';

export interface QuestionBankItem {
  id: string;
  grade?: number | null;
  subject_code: string;
  subject_name?: string | null;
  unit_code?: string | null;
  unit_name?: string | null;
  lesson_code?: string | null;
  lesson_name?: string | null;
  question_text: string;
  question_type: QuestionType;
  options: string[];
  correct_answer: string;
  explanation?: string | null;
  hint?: string | null;
  difficulty: QuestionDifficulty;
  source: QuestionSource;
  author_id?: string | null;
  is_published: boolean;
  created_at?: string;
}

export interface QuestionBankFilter {
  grade?: number | null;
  subjectCode?: string;
  unitCode?: string;
  lessonCode?: string;
  difficulty?: QuestionDifficulty | '';
  source?: QuestionSource | '';
  search?: string;
  limit?: number;
  offset?: number;
}

const BOOKMARKS_KEY = 'lms_question_bank_bookmarks_v1';

async function getAuthHeader(): Promise<Record<string, string>> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export const questionBankService = {
  async list(filter: QuestionBankFilter = {}): Promise<{ items: QuestionBankItem[]; total: number }> {
    const qs = new URLSearchParams();
    if (filter.grade) qs.set('grade', String(filter.grade));
    if (filter.subjectCode) qs.set('subjectCode', filter.subjectCode);
    if (filter.unitCode) qs.set('unitCode', filter.unitCode);
    if (filter.lessonCode) qs.set('lessonCode', filter.lessonCode);
    if (filter.difficulty) qs.set('difficulty', filter.difficulty);
    if (filter.source) qs.set('source', filter.source);
    if (filter.search) qs.set('search', filter.search);
    if (filter.limit) qs.set('limit', String(filter.limit));
    if (filter.offset) qs.set('offset', String(filter.offset));

    try {
      const res = await fetch(toApiUrl(`/api/question-bank?${qs.toString()}`));
      if (res.ok) {
        const json = await res.json();
        return {
          items: Array.isArray(json.items) ? json.items : [],
          total: Number(json.total || 0),
        };
      }
    } catch {
      // Fallback to direct Supabase query if API server is not running
    }

    try {
      let query = supabase
        .from('question_bank')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(filter.limit || 30);

      if (filter.grade) query = query.eq('grade', filter.grade);
      if (filter.subjectCode) query = query.eq('subject_code', filter.subjectCode);
      if (filter.unitCode) query = query.eq('unit_code', filter.unitCode);
      if (filter.lessonCode) query = query.eq('lesson_code', filter.lessonCode);
      if (filter.difficulty) query = query.eq('difficulty', filter.difficulty);
      if (filter.source) query = query.eq('source', filter.source);
      if (filter.search) query = query.ilike('question_text', `%${filter.search}%`);

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return { items: data as QuestionBankItem[], total: data.length };
      }
    } catch {
      // ignore
    }

    return { items: [], total: 0 };
  },

  async create(payload: Omit<QuestionBankItem, 'id' | 'is_published'>): Promise<{ item?: QuestionBankItem; error?: string }> {
    const authHeaders = await getAuthHeader();
    const res = await fetch(toApiUrl('/api/question-bank'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { error: json.error || 'تعذر حفظ السؤال.' };
    return { item: json.item };
  },

  async remove(id: string): Promise<{ deleted: boolean; error?: string }> {
    const authHeaders = await getAuthHeader();
    const res = await fetch(toApiUrl(`/api/question-bank/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers: authHeaders,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { deleted: false, error: json.error || 'تعذر حذف السؤال.' };
    return { deleted: true };
  },

  getBookmarks(): string[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  toggleBookmark(id: string): string[] {
    const current = new Set<string>(this.getBookmarks());
    if (current.has(id)) current.delete(id);
    else current.add(id);
    const arr: string[] = Array.from(current);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(arr));
    }
    return arr;
  },
};
