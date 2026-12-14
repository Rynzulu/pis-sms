export interface CbtQuestionLike {
  question_id: string;
  question_type: 'mcq' | 'true_false' | 'short_answer' | 'essay' | string;
  prompt: string;
  options?: string[];
  correct_answer?: string;
  marks: number;
  explanation?: string;
}

export interface CbtExamLike {
  exam_id: string;
  title?: string;
  duration_minutes?: number;
  questions: CbtQuestionLike[];
  [key: string]: any;
}

export interface CbtQuestionAnswerInput {
  question_id: string;
  answer_text: string;
}

export interface CbtGradedAnswerResult {
  question_id: string;
  answer_text: string;
  is_correct: boolean;
  marks_awarded: number;
  needs_manual_grading: boolean;
}

export interface CbtGradingSummary {
  total_possible: number;
  auto_graded_score: number;
  total_score: number;
  percentage: number;
  has_manual_questions: boolean;
  grading_status: 'auto_graded' | 'awaiting_teacher_review' | 'graded';
  graded_answers: CbtGradedAnswerResult[];
}

export function normalizeObjectiveAnswer(raw: string | null | undefined): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function isObjectiveAnswerCorrect(
  question: Pick<CbtQuestionLike, 'question_type' | 'correct_answer'>,
  studentAnswer: string
): boolean {
  const expected = normalizeObjectiveAnswer(question.correct_answer);
  const actual = normalizeObjectiveAnswer(studentAnswer);
  if (!expected || !actual) return false;
  if (question.question_type === 'mcq' || question.question_type === 'true_false') {
    return actual === expected;
  }
  if (question.question_type === 'short_answer') {
    // Allow pipe-separated acceptable variants like "lusaka|city of lusaka"
    const acceptedVariants = expected.split('|').map((v) => v.trim()).filter(Boolean);
    return acceptedVariants.includes(actual);
  }
  return false;
}

/**
 * Strips `correct_answer` and `explanation` from CBT exams sent to student clients
 * so learners cannot inspect answer keys via browser DevTools or state payloads.
 */
export function stripSingleExamForStudent<T extends CbtExamLike>(exam: T): T {
  const questions = Array.isArray(exam.questions)
    ? exam.questions.map((q) => {
        const { correct_answer: _ca, explanation: _exp, ...safeQ } = q;
        return safeQ as CbtQuestionLike;
      })
    : [];
  return {
    ...exam,
    questions,
  };
}

export function stripExamAnswersForStudent<T extends CbtExamLike>(exams: T[] | undefined | null): T[] {
  if (!Array.isArray(exams)) return [];
  return exams.map((exam) => stripSingleExamForStudent(exam));
}

export function gradeCbtSubmissionServerSide(
  exam: CbtExamLike,
  answers: CbtQuestionAnswerInput[],
  teacherOverrides?: Record<string, number>
): CbtGradingSummary {
  const answerMap = new Map<string, string>();
  for (const a of answers || []) {
    if (a && a.question_id) {
      answerMap.set(String(a.question_id), String(a.answer_text ?? ''));
    }
  }

  let totalPossible = 0;
  let autoGradedScore = 0;
  let hasManualQuestions = false;
  const gradedAnswers: CbtGradedAnswerResult[] = [];

  for (const q of exam.questions || []) {
    const maxMarks = Math.max(0, Number(q.marks) || 0);
    totalPossible += maxMarks;
    const studentAnswer = answerMap.get(String(q.question_id)) ?? '';

    if (q.question_type === 'essay') {
      hasManualQuestions = true;
      const override = teacherOverrides?.[q.question_id];
      const awarded = override !== undefined ? Math.min(maxMarks, Math.max(0, Number(override) || 0)) : 0;
      gradedAnswers.push({
        question_id: q.question_id,
        answer_text: studentAnswer,
        is_correct: awarded >= maxMarks && maxMarks > 0,
        marks_awarded: awarded,
        needs_manual_grading: override === undefined,
      });
    } else {
      const correct = isObjectiveAnswerCorrect(q, studentAnswer);
      const awarded = correct ? maxMarks : 0;
      autoGradedScore += awarded;
      gradedAnswers.push({
        question_id: q.question_id,
        answer_text: studentAnswer,
        is_correct: correct,
        marks_awarded: awarded,
        needs_manual_grading: false,
      });
    }
  }

  const totalScore = gradedAnswers.reduce((sum, item) => sum + item.marks_awarded, 0);
  const percentage = totalPossible > 0 ? Math.round((totalScore / totalPossible) * 1000) / 10 : 0;
  const stillNeedsManual = gradedAnswers.some((item) => item.needs_manual_grading);

  return {
    total_possible: totalPossible,
    auto_graded_score: autoGradedScore,
    total_score: totalScore,
    percentage,
    has_manual_questions: hasManualQuestions,
    grading_status: stillNeedsManual ? 'awaiting_teacher_review' : hasManualQuestions ? 'graded' : 'auto_graded',
    graded_answers: gradedAnswers,
  };
}

export function isExamSubmissionWithinWindow(
  startedAtIso: string | null | undefined,
  durationMinutes: number,
  submittedAtIso: string = new Date().toISOString(),
  graceSeconds = 45
): { allowed: boolean; elapsedSeconds: number; maxAllowedSeconds: number } {
  const maxAllowedSeconds = Math.max(60, Math.round((Number(durationMinutes) || 30) * 60)) + Math.max(0, graceSeconds);
  if (!startedAtIso) {
    return { allowed: true, elapsedSeconds: 0, maxAllowedSeconds };
  }
  const startMs = Date.parse(startedAtIso);
  const subMs = Date.parse(submittedAtIso);
  if (Number.isNaN(startMs) || Number.isNaN(subMs)) {
    return { allowed: true, elapsedSeconds: 0, maxAllowedSeconds };
  }
  const elapsedSeconds = Math.max(0, Math.round((subMs - startMs) / 1000));
  return {
    allowed: elapsedSeconds <= maxAllowedSeconds,
    elapsedSeconds,
    maxAllowedSeconds,
  };
}
