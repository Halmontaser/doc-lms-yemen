import type { TutorPersona } from './deeptutor-types';

export interface LearnerProfile {
  userId: string;
  userName: string;
  favoritePersona: TutorPersona;
  activePartnerId: string;
  knownConcepts: string[];
  weakConcepts: string[];
  masteryScores: Record<string, number>;
  xp: number;
  streak: number;
  lastActiveLesson: string;
  createdAt: number;
  updatedAt: number;
}

export interface AgentMemoryItem {
  id: string;
  agentId: string;
  category: 'fact' | 'preference' | 'concept' | 'mistake' | 'note';
  text: string;
  lessonCode: string;
  timestamp: number;
}

export class DeepTutorMemoryManager {
  private static PROFILE_KEY = "deeptutor_learner_profile_v1";
  private static MEMORIES_KEY = "deeptutor_agent_memories_v1";
  private static CHAT_SESSIONS_KEY = "deeptutor_chat_sessions_v1";

  /**
   * Get or initialize persistent learner profile from Browser LocalStorage
   */
  public static getProfile(): LearnerProfile {
    if (typeof localStorage === 'undefined') return this.createDefaultProfile();
    try {
      const raw = localStorage.getItem(this.PROFILE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn("Failed to load learner profile from storage:", e);
    }
    const defaultProfile = this.createDefaultProfile();
    try {
      localStorage.setItem(this.PROFILE_KEY, JSON.stringify(defaultProfile));
    } catch (_e) {}
    return defaultProfile;
  }

  /**
   * Save learner profile to persistent LocalStorage
   */
  public static saveProfile(profile: Partial<LearnerProfile>): LearnerProfile {
    const current = this.getProfile();
    const updated: LearnerProfile = {
      ...current,
      ...profile,
      updatedAt: Date.now()
    };
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(this.PROFILE_KEY, JSON.stringify(updated));
      } catch (e) {
        console.warn("Failed to persist learner profile:", e);
      }
    }
    return updated;
  }

  /**
   * Add persistent memory entry accessible by all Partner Agents & Sessions
   */
  public static addMemory(
    agentId: string,
    text: string,
    category: AgentMemoryItem['category'] = 'concept',
    lessonCode: string = 'general'
  ): AgentMemoryItem {
    const memories = this.getMemories();
    const newEntry: AgentMemoryItem = {
      id: `mem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      agentId,
      category,
      text,
      lessonCode,
      timestamp: Date.now()
    };

    memories.unshift(newEntry);
    const trimmed = memories.slice(0, 200);

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(this.MEMORIES_KEY, JSON.stringify(trimmed));
      } catch (e) {
        console.warn("Failed to save agent memory:", e);
      }
    }

    return newEntry;
  }

  /**
   * Retrieve memories filtered by agentId or lessonCode
   */
  public static getMemories(agentId?: string, lessonCode?: string): AgentMemoryItem[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(this.MEMORIES_KEY);
      let items: AgentMemoryItem[] = raw ? JSON.parse(raw) : [];

      if (agentId) {
        items = items.filter(m => m.agentId === agentId || m.agentId === 'all');
      }
      if (lessonCode) {
        items = items.filter(m => m.lessonCode === lessonCode || m.lessonCode === 'general');
      }

      return items;
    } catch (e) {
      console.warn("Failed to load memories:", e);
      return [];
    }
  }

  /**
   * Save persistent chat messages per session/lesson
   */
  public static saveSessionChat(lessonCode: string, messages: any[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(this.CHAT_SESSIONS_KEY);
      const sessions = raw ? JSON.parse(raw) : {};
      sessions[lessonCode] = messages.slice(-50);
      localStorage.setItem(this.CHAT_SESSIONS_KEY, JSON.stringify(sessions));
    } catch (e) {
      console.warn("Failed to save chat session:", e);
    }
  }

  /**
   * Load persistent chat messages for a lesson
   */
  public static loadSessionChat(lessonCode: string): any[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(this.CHAT_SESSIONS_KEY);
      if (!raw) return [];
      const sessions = JSON.parse(raw);
      return sessions[lessonCode] || [];
    } catch (e) {
      console.warn("Failed to load chat session:", e);
      return [];
    }
  }

  /**
   * Export all browser memories as a JSON object
   */
  public static exportMemoryJSON(): string {
    return JSON.stringify({
      profile: this.getProfile(),
      memories: this.getMemories(),
      exportedAt: new Date().toISOString()
    }, null, 2);
  }

  /**
   * Clear all stored memories
   */
  public static clearAll(): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(this.PROFILE_KEY);
    localStorage.removeItem(this.MEMORIES_KEY);
    localStorage.removeItem(this.CHAT_SESSIONS_KEY);
  }

  private static createDefaultProfile(): LearnerProfile {
    return {
      userId: `user-${Math.random().toString(36).substring(2, 9)}`,
      userName: 'المتعلم الشغوف',
      favoritePersona: 'socratic',
      activePartnerId: 'socratic-bot',
      knownConcepts: ['الاستكشاف والتحليل الأول'],
      weakConcepts: [],
      masteryScores: {},
      xp: 40,
      streak: 1,
      lastActiveLesson: '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }
}
