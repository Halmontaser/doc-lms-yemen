export type QuestionType = 
  | 'mcp'          // Multiple Choice Question
  | 'tf'           // True/False
  | 'match'        // Matching
  | 'blank'        // Fill in the blank
  | 'drag_text'    // Drag text into gaps
  | 'short_answer' // Short answer
  | 'long_answer'  // Long answer / Essay
  | 'passage';     // Passage / Parent context block without direct answer

export interface ActivityQuestion {
  id: string;
  activity_id: string;
  parent_id?: string | null;
  type: QuestionType;
  content: string;
  options?: any;
  correct_answer?: any;
  explanation?: string;
  difficulty: number;
  question_number?: number;
  order_index: number;
  points: number;
  created_at?: string;
  updated_at?: string;
  sub_questions?: ActivityQuestion[];
}

export interface McpOption {
  id: string;
  text: string;
}

export interface MatchOption {
  id: string;
  left: string;
  right: string;
}

export interface BlankOption {
  [key: string]: string; // map gap index to correct answer
}
