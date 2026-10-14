import type { CourseLessonContext, ChatMessage, TutorPersona, SelectedUnitContext } from './deeptutor-types';
import { generateTutorResponse } from './deeptutor-ai';

export interface DeepTutorBackendStatus {
  isConnected: boolean;
  serverUrl: string;
  version?: string;
  error?: string;
}

export class DeepTutorClient {
  private static DEFAULT_SERVER_URL = "http://localhost:8001";
  private static STORAGE_KEY = "deeptutor_backend_url";

  public static getServerUrl(): string {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(this.STORAGE_KEY) || this.DEFAULT_SERVER_URL;
    }
    return this.DEFAULT_SERVER_URL;
  }

  public static setServerUrl(url: string): void {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.STORAGE_KEY, cleanUrl);
    }
  }

  public static getWsUrl(): string {
    const httpUrl = this.getServerUrl();
    return httpUrl.replace(/^http/, 'ws');
  }

  /**
   * Check connection status to D:\projects\deeptutor backend
   */
  public static async checkHealth(): Promise<DeepTutorBackendStatus> {
    const serverUrl = this.getServerUrl();
    try {
      const res = await fetch(`${serverUrl}/api/v1/settings`, { method: 'GET', headers: { 'Accept': 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        return { isConnected: true, serverUrl, version: data?.version || '1.4.12' };
      }
      
      // Secondary health check fallback
      const healthRes = await fetch(`${serverUrl}/api/v1/system/health`).catch(() => null);
      if (healthRes && healthRes.ok) {
        return { isConnected: true, serverUrl, version: '1.4.12' };
      }

      return { isConnected: false, serverUrl, error: `استجابة غير صحيحة (${res.status})` };
    } catch (err: any) {
      return { isConnected: false, serverUrl, error: 'سيرفر DeepTutor (D:\\projects\\deeptutor) غير متصل حالياً' };
    }
  }

  /**
   * Send chat query to D:\projects\deeptutor or fallback to AI engine
   */
  public static async queryTutor(
    query: string,
    courseData?: CourseLessonContext,
    persona: TutorPersona = 'socratic',
    sessionId?: string,
    selectedContexts?: SelectedUnitContext[]
  ): Promise<Partial<ChatMessage>> {
    const status = await this.checkHealth();

    // If D:\projects\deeptutor server is connected, query the API
    if (status.isConnected) {
      try {
        const res = await fetch(`${status.serverUrl}/api/v1/chat/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: query,
            persona,
            session_id: sessionId || `course-${courseData?.lesson_code || 'default'}`,
            context: {
              subject: courseData?.subject_name,
              unit: courseData?.unit_name,
              lesson: courseData?.lesson_name,
              pages: courseData?.content_pages,
              selected_units: selectedContexts?.map(c => ({
                subject: c.subject_name,
                unit: c.unit_name,
                lessons: c.lessons.map(l => l.lesson_name)
              }))
            }
          })
        });

        if (res.ok) {
          const json = await res.json();
          return {
            text: json.response || json.message || json.text,
            suggestions: json.suggestions || ['اشرح لي المزيد', 'سؤال آخر'],
            concepts: json.concepts || ['مفهوم مستخرج']
          };
        }
      } catch (e) {
        console.warn("Direct HTTP chat failed, using fallback:", e);
      }
    }

    // Fallback to internal heuristic AI engine
    return generateTutorResponse(query, courseData, persona);
  }

  /**
   * Fetch generated questions from D:\projects\deeptutor API
   */
  public static async fetchServerQuestions(courseData?: CourseLessonContext): Promise<any[] | null> {
    const status = await this.checkHealth();
    if (!status.isConnected) return null;

    try {
      const res = await fetch(`${status.serverUrl}/api/v1/questions?module_id=${courseData?.lesson_code || ''}&limit=10`);
      if (res.ok) {
        const json = await res.json();
        if (json.questions && json.questions.length > 0) {
          return json.questions;
        }
      }
    } catch (err) {
      console.warn("Could not fetch server questions:", err);
    }
    return null;
  }
}
