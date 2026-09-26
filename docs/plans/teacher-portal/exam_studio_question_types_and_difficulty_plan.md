# 🇾🇪 Implementation Plan: Exam Studio Question Types (TF/MCQ), Dynamic Options, Feedback & Difficulty

## Goal Description
Enhance the **Exam Studio (`QuizExamStudioTab`)** in the Teacher Dashboard to allow Yemeni teachers to create richer, more flexible, and MoE-aligned automated quizzes by:
1. **Adding Question Type Selection**: Switch between **اختيار من متعدد (MCQ / Multiple Choice)** and **صح أو خطأ (TF / True or False)** for each question.
2. **Dynamic Options Rendering**:
   - **When True/False (`true_false`)**: Automatically renders two high-contrast choice cards (`✓ صح / صواب` and `✗ خطأ / خطأ`), allowing 1-click designation of the correct answer.
   - **When Multiple Choice (`multiple_choice`)**: Renders 4 standard options with Arabic letter designations (**أ**، **ب**، **ج**، **د**), with text inputs and clear correct-answer radio/letter badges.
3. **Intuitive Correct Answer Designation**: Visual emerald styling (`border-emerald-500`, background glow, checkmark icon) that makes the selected correct answer obvious.
4. **Model Answer Feedback & Explanation**: A dedicated feedback field for each question (`explanation` / `feedback`) that explains the rationale and steps, visible to students immediately upon submission.
5. **Question Difficulty Level (`difficulty`)**: A 3-tier difficulty selector for each question:
   - 🟢 **سهل (Easy)** - Default: 1 Point
   - 🟡 **متوسط (Medium)** - Default: 2 Points
   - 🔴 **صعب / متقدم (Hard)** - Default: 3 Points
   With visual badges in the quiz list and share views.

---

## User Review Required
> [!IMPORTANT]
> **Data Model Compatibility**:
> `TeacherQuizQuestion` will be backward-compatible with existing quizzes. If an existing question has no `difficulty`, it defaults to `'medium'`. If it has no `question_type`, it detects 2 options as `'true_false'` and 4 options as `'multiple_choice'`.

> [!TIP]
> **1-Click Switching**: Switching a question from MCQ to True/False preserves the question text and explanation, while dynamically adjusting the options array without losing the question.

---

## Proposed Changes

### Component 1: TypeScript Interfaces & Service Updates
#### [MODIFY] `src/services/teacherService.ts`
- Extend `TeacherQuizQuestion`:
  ```ts
  export interface TeacherQuizQuestion {
    id?: string;
    question_text: string;
    question_type: 'multiple_choice' | 'true_false' | 'short_answer';
    options: string[];
    correct_answer: string;
    explanation?: string;
    feedback?: string;
    difficulty?: 'easy' | 'medium' | 'hard';
    points?: number;
  }
  ```
- Extend `TeacherQuiz`:
  ```ts
  export interface TeacherQuiz {
    // ...existing fields...
    difficulty?: 'easy' | 'medium' | 'hard';
  }
  ```
- In `teacherService.createQuiz`: Persist `difficulty` and `feedback` into question records and local storage cache.

---

### Component 2: Exam Studio UI Overhaul
#### [MODIFY] `src/components/TeacherDashboard/QuizExamStudioTab.tsx`
- **Question State & Handlers**:
  - `handleAddQuestion`: Creates new question with `question_type: 'multiple_choice'`, `options: ['', '', '', '']`, `difficulty: 'medium'`, `points: 2`.
  - `handleTypeChange(qIdx, type)`:
    - If `type === 'true_false'`: sets `options = ['صح', 'خطأ']`, `correct_answer = 'صح'`, `points = 1`.
    - If `type === 'multiple_choice'`: sets `options = ['', '', '', '']`, `correct_answer = ''`, `points = 2`.
  - `handleDifficultyChange(qIdx, difficulty)`:
    - Sets `difficulty` and recommends points (`easy` -> 1, `medium` -> 2, `hard` -> 3).
- **Question Card Layout**:
  1. **Card Header**:
     - Question Number badge.
     - **Question Type Toggle**:
       - `[ 🔘 اختيار من متعدد ]`
       - `[ 🔘 صح أو خطأ ]`
     - **Difficulty Level Selector**:
       - `[ 🟢 سهل ]` `[ 🟡 متوسط ]` `[ 🔴 صعب ]`
     - **Points Input**: Small numeric input for question score.
     - **Delete Question Button**.
  2. **Question Text**:
     - Clear input with context-aware placeholder.
  3. **Dynamic Options Viewport**:
     - **If `true_false`**:
       - 2 interactive cards for `صح` (True) and `خطأ` (False).
       - Clicking either card marks it with `✓ الإجابة الصحيحة` in emerald/green.
     - **If `multiple_choice`**:
       - 4 option rows with Arabic letter chips (**أ**، **ب**، **ج**، **د**).
       - Clicking the letter chip or radio sets that option as the `correct_answer`.
       - Text input for each choice.
  4. **Feedback & Explanation (التغذية الراجعة)**:
     - An input/textarea for explanation: `"تفسير الإجابة النموذجية والتغذية الراجعة (يظهر للطالب بعد الحل)..."`.
- **Quiz Card Enhancement in List**:
  - Display difficulty pills (`🟢 سهل`, `🟡 متوسط`, `🔴 صعب`).
  - Display breakdown of question types (e.g. `2 صح/خطأ • 4 خيارات متعددة`).

---

## Verification Plan

### Automated Verification
```bash
# 1. Typecheck
npx tsc --noEmit

# 2. Build verification
npm run build
```
*(Strict constraint: English-only terminal commands).*

### Manual UI Verification Steps
1. Navigate to `http://localhost:3000/teacher-dashboard?tab=quiz-studio`.
2. Click **"إنشاء اختبار تفاعلي / مؤتمت جديد"**:
   - Verify modal opens.
3. Test **Question Type Switching**:
   - Add a new question.
   - Click **"صح أو خطأ"**:
     - Confirm the options transform into 2 cards: `صح` and `خطأ`.
     - Click `خطأ`: Confirm it is highlighted in emerald with `✓ الإجابة الصحيحة`.
   - Click **"اختيار من متعدد"**:
     - Confirm the options transform into 4 option rows (أ، ب، ج، د).
     - Enter text in choices and click (ج): Confirm option (ج) is designated as the correct answer.
4. Test **Difficulty Selector**:
   - Switch between `سهل`, `متوسط`, `صعب`.
   - Confirm the difficulty badge highlights and the points field updates appropriately.
5. Test **Feedback / Explanation**:
   - Enter model answer feedback in the explanation field.
6. Click **"حفظ ونشر الاختبار"**:
   - Confirm quiz saves successfully.
   - In the quiz list, verify the new quiz card reflects the difficulty and question counts.
