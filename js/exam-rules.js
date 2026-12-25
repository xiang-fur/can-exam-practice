/**
 * 题库范围、模拟考试计分与进度同步规则模块（无 DOM / UI 依赖）
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

import { normalizeSelected, isAnswerCorrect } from './question-bank.js';

export const REQUIRED_CATEGORY_IDS = new Set(['cat1', 'cat2', 'cat3', 'cat4', 'cat5']);
export const AUTO_NEXT_DELAY_MS = 1200;
export const DEFAULT_EXAM_COUNT = 100;
export const DEFAULT_EXAM_DURATION_MIN = 60;
export const DEFAULT_EXAM_PASS_SCORE = 90;

export function isCategoryRequired(categoryId) {
  return REQUIRED_CATEGORY_IDS.has(categoryId);
}

/**
 * 将模拟考试中的单题作答同步到刷题进度：
 * - 刷题时未刷过的题目：立即同步（同场考试内改选可更新，清空多选则撤回该笔新增记录）。
 * - 刷题时已刷过的题目：答题阶段暂不覆盖既有记录。
 */
export function syncExamAnswerToStorage(storage, examState, q, selected) {
  if (!storage || !examState || !q) return;
  if (!examState.seededProgressIds) {
    examState.seededProgressIds = new Set();
  }
  const selArr = normalizeSelected(selected);
  const alreadySeeded = examState.seededProgressIds.has(q.id);
  const hasExisting = Boolean(storage.getProgress(q.id));

  if (hasExisting && !alreadySeeded) return;

  if (selArr.length === 0) {
    if (alreadySeeded) {
      storage.clearProgress([q.id]);
      examState.seededProgressIds.delete(q.id);
    }
    return;
  }

  const ok = isAnswerCorrect(q, selArr);
  const savedSel = q.type === 'multiple' ? selArr : selArr[0];
  examState.seededProgressIds.add(q.id);
  storage.recordAnswer(q.id, savedSel, ok);
}

/**
 * 模拟考试交卷评分并同步结果：
 * - 考试答对：仅同步未刷过的题目，保留既有刷题记录。
 * - 考试答错：无论此前刷题是否答对，均加入错题本并覆盖计为错误。
 */
export function gradeAndRecordExamSession({ storage, questions, answers, examState }) {
  const total = questions.length;
  const usedSeconds = Math.min(
    examState.totalSeconds,
    Math.max(1, examState.totalSeconds - examState.remainingSeconds)
  );

  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const gradedAnswers = {};

  questions.forEach((q) => {
    const rec = answers[q.id];
    const sel = rec ? normalizeSelected(rec.selected) : [];
    if (sel.length === 0) {
      unansweredCount += 1;
      gradedAnswers[q.id] = { selected: [], isCorrect: false, unanswered: true, submitted: true };
      return;
    }

    const ok = isAnswerCorrect(q, sel);
    const savedSel = q.type === 'multiple' ? sel : sel[0];
    gradedAnswers[q.id] = {
      selected: savedSel,
      isCorrect: ok,
      unanswered: false,
      submitted: true
    };

    if (ok) {
      correctCount += 1;
      syncExamAnswerToStorage(storage, examState, q, savedSel);
    } else {
      wrongCount += 1;
      storage.addWrong(q.id);
      storage.recordAnswer(q.id, savedSel, false);
    }
  });

  const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const passed = score >= examState.passScore;

  return {
    questions,
    answers: gradedAnswers,
    score,
    passScore: examState.passScore,
    passed,
    correctCount,
    wrongCount,
    unansweredCount,
    usedSeconds
  };
}
