/**
 * UI 交互控制器（仅处理界面渲染与用户事件）
 *
 * 题库加载与判题由 ./js/question-bank.js 独立提供；
 * 本地存储由 ./js/storage.js 独立提供；
 * 浏览器自适应夜间模式由 ./js/theme.js 独立提供。
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

import {
  createQuestionBank,
  getQuestionTypeLabel,
  getOptionKeys,
  getCorrectKeys,
  normalizeSelected,
  isAnswerCorrect,
  getCorrectAnswerText,
  getExplanationText,
  getExplanationLabel,
  shuffleArray
} from './js/question-bank.js';
import { ExamStorage } from './js/storage.js';
import { ThemeManager } from './js/theme.js';
import { WebAppManager } from './js/webapp.js';

const ICONS = {
  sun: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>',
  moon: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>'
};

const bank = createQuestionBank({ basePath: './data' });
const storage = new ExamStorage();

const uiState = {
  currentView: 'loading',
  session: null,
  examResult: null,
  examTimerId: null,
  autoNextTimerId: null,
  toastTimerId: null,
  confirmCallback: null,
  searchRevealed: new Set(),
  lastFilteredQuestions: []
};

const $ = (id) => document.getElementById(id);

const views = {
  loading: $('loading-view'),
  error: $('error-view'),
  home: $('home-view'),
  quiz: $('quiz-view'),
  result: $('exam-result-view'),
  search: $('search-view')
};

const themeManager = new ThemeManager({
  getPreference: () => storage.getSetting('theme'),
  setPreference: (val) => storage.setSetting('theme', val),
  onChange: ({ preference, effective }) => {
    const iconHtml = effective === 'dark' ? ICONS.sun : ICONS.moon;
    document.querySelectorAll('.theme-icon').forEach((el) => {
      el.innerHTML = iconHtml;
    });
    document.querySelectorAll('#theme-chips .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeVal === preference);
    });
    const hintEl = $('theme-system-hint');
    if (hintEl) {
      const sysLabel = themeManager.getSystemTheme() === 'dark' ? '深色' : '浅色';
      hintEl.textContent =
        preference === 'system'
          ? `当前已跟随浏览器系统外观（${sysLabel}模式）`
          : `当前已手动固定为${preference === 'dark' ? '深色' : '浅色'}模式（系统为${sysLabel}）`;
    }
  }
});

const webAppManager = new WebAppManager({
  isDismissed: () => Boolean(storage.getSetting('webappGuideDismissed')),
  setDismissed: (val) => storage.setSetting('webappGuideDismissed', Boolean(val)),
  onChange: ({ visible, info }) => {
    const card = $('webapp-guide');
    if (!card) return;
    card.classList.toggle('hidden', !visible);
    if (!visible) return;

    $('webapp-guide-title').textContent = info.title;
    $('webapp-guide-desc').textContent = info.desc;

    const installBtn = $('btn-install-webapp');
    installBtn.classList.toggle('hidden', !info.canOneTapInstall);
    if (info.canOneTapInstall && info.actionLabel) {
      installBtn.textContent = info.actionLabel;
    }
  },
  onInstalled: () => {
    showToast('已添加到主屏幕，支持离线全屏刷题');
  }
});

// =========================================================================
// 通用 UI 辅助
// =========================================================================
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function highlightText(text, keyword) {
  const safe = escapeHtml(text);
  const trimmed = keyword.trim();
  if (!trimmed) return safe;
  const escapedKw = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe.replace(new RegExp(`(${escapedKw})`, 'gi'), '<mark>$1</mark>');
}

function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  if (uiState.toastTimerId) clearTimeout(uiState.toastTimerId);
  uiState.toastTimerId = setTimeout(() => {
    el.classList.add('hidden');
  }, 2000);
}

function clearAutoNextTimer() {
  if (uiState.autoNextTimerId) {
    clearTimeout(uiState.autoNextTimerId);
    uiState.autoNextTimerId = null;
  }
}

function clearExamTimer() {
  if (uiState.examTimerId) {
    clearInterval(uiState.examTimerId);
    uiState.examTimerId = null;
  }
}

function showView(name) {
  clearAutoNextTimer();
  Object.keys(views).forEach((key) => {
    views[key].classList.toggle('hidden', key !== name);
  });
  uiState.currentView = name;
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function openModal(id) {
  const el = $(id);
  if (el) el.classList.remove('hidden');
}

function closeModal(id) {
  const el = $(id);
  if (el) el.classList.add('hidden');
}

function isAnyModalOpen() {
  return Boolean(document.querySelector('.modal-backdrop:not(.hidden)'));
}

function closeAllModals() {
  document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach((el) => {
    el.classList.add('hidden');
  });
  uiState.confirmCallback = null;
}

function showConfirm(title, desc, okText, onConfirm, isDanger = true) {
  $('confirm-title').textContent = title;
  $('confirm-desc').textContent = desc;
  const okBtn = $('btn-confirm-ok');
  okBtn.textContent = okText || '确认';
  okBtn.className = isDanger ? 'btn btn-danger' : 'btn btn-primary';
  uiState.confirmCallback = onConfirm;
  openModal('modal-confirm');
}

// =========================================================================
// 初始化加载独立题库
// =========================================================================
async function initData() {
  showView('loading');
  try {
    await bank.loadAll();
    storage.pruneUnknownIds((id) => bank.hasQuestion(id));

    populateSearchCategoryFilter();
    updateExamCustomMax();
    renderHome();
    showView('home');
  } catch (err) {
    console.error('加载题库失败:', err);
    const isFileProto = window.location.protocol === 'file:';
    $('error-message').textContent = isFileProto
      ? '检测到当前通过 file:// 本地文件方式打开，浏览器已拦截模块与 JSON 读取请求。'
      : `加载题库时发生错误：${err.message || '网络或文件读取失败'}`;
    showView('error');
  }
}

// =========================================================================
// 首页渲染
// =========================================================================
function renderHome() {
  const manifest = bank.getManifest();
  if (!manifest) return;

  const allQuestions = bank.getAllQuestions();
  const stats = storage.computeStats(allQuestions.map((q) => q.id));
  const pct = stats.total > 0 ? Math.round((stats.answered / stats.total) * 100) : 0;

  $('app-title').textContent = '白云机场长期证刷题';
  $('app-subtitle').textContent = manifest.subject
    ? `${manifest.subject} · 2025 题库`
    : manifest.title || '2025 题库';

  $('stat-answered').textContent = String(stats.answered);
  $('stat-total').textContent = String(stats.total);
  $('stat-accuracy').textContent = stats.accuracy === null ? '--' : `${stats.accuracy}%`;
  $('stat-progress-fill').style.width = `${pct}%`;
  $('stat-progress-track').setAttribute('aria-valuenow', String(pct));

  const breakdown = bank.getBreakdown();
  const parts = [`单选 ${breakdown.single}`, `判断 ${breakdown.judge}`];
  if (breakdown.multiple > 0) parts.push(`多选 ${breakdown.multiple}`);
  $('stat-bank-breakdown').textContent = parts.join(' · ');
  $('stat-correct-detail').textContent = `答对 ${stats.correct} · 答错 ${stats.wrong}`;

  const lastAllIdx = storage.getLastIndex('all') || 0;
  $('meta-sequential').textContent =
    stats.answered > 0 ? `上次练至第 ${Math.min(lastAllIdx + 1, stats.total)} 题` : `共 ${stats.total} 题按序练习`;

  $('badge-wrong-count').textContent = String(storage.getWrongIds().length);
  $('badge-fav-count').textContent = String(storage.getFavoriteIds().length);

  const categories = bank.getCategories();
  $('category-count-hint').textContent = `共 ${categories.length} 个分类`;

  const listEl = $('category-list');
  listEl.innerHTML = '';

  categories.forEach((cat, idx) => {
    const catQuestions = bank.getQuestionsByCategory(cat.categoryId);
    const catStats = storage.computeStats(catQuestions.map((q) => q.id));
    const catPct = catStats.total > 0 ? Math.round((catStats.answered / catStats.total) * 100) : 0;
    const accText = catStats.accuracy === null ? '未开始' : `正确率 ${catStats.accuracy}%`;
    const sCount = (cat.counts && cat.counts.single) || 0;
    const jCount = (cat.counts && cat.counts.judge) || 0;
    const tCount = (cat.counts && cat.counts.total) || catStats.total;

    const card = document.createElement('div');
    card.className = 'glass-card cat-card';
    card.innerHTML = `
      <div class="cat-card-top">
        <div>
          <div class="cat-name">${idx + 1}. ${escapeHtml(cat.shortName || cat.category)}</div>
          <div class="cat-counts">单选 ${sCount} · 判断 ${jCount} · 共 ${tCount} 题</div>
        </div>
        <div class="cat-acc">${accText}</div>
      </div>
      <div class="cat-progress-row">
        <div class="progress-track">
          <div class="progress-fill" style="width: ${catPct}%"></div>
        </div>
        <span class="cat-progress-text">${catStats.answered} / ${tCount}</span>
      </div>
      <div class="cat-actions">
        <button type="button" class="btn btn-primary cat-btn-primary" data-cat-seq="${escapeHtml(cat.categoryId)}">
          ${catStats.answered > 0 && catStats.answered < tCount ? '继续练习' : '顺序练习'}
        </button>
        <button type="button" class="btn btn-glass" data-cat-rand="${escapeHtml(cat.categoryId)}">随机刷题</button>
      </div>
    `;

    card.querySelector('[data-cat-seq]').addEventListener('click', () => startCategoryPractice(cat, false));
    card.querySelector('[data-cat-rand]').addEventListener('click', () => startCategoryPractice(cat, true));
    listEl.appendChild(card);
  });
}

// =========================================================================
// 会话启动
// =========================================================================
function findResumeIndex(questions, scopeKey) {
  const savedIdx = storage.getLastIndex(scopeKey);
  if (typeof savedIdx === 'number' && savedIdx >= 0 && savedIdx < questions.length) {
    return savedIdx;
  }
  const firstUnanswered = questions.findIndex((q) => !storage.getProgress(q.id));
  return firstUnanswered >= 0 ? firstUnanswered : 0;
}

function startSession(config) {
  clearExamTimer();
  clearAutoNextTimer();

  if (!config.questions || config.questions.length === 0) {
    showToast('当前没有可练习的题目');
    return;
  }

  uiState.session = {
    mode: config.mode,
    title: config.title,
    scopeKey: config.scopeKey || null,
    usePersistedProgress: Boolean(config.usePersistedProgress),
    questions: config.questions,
    index: Math.max(0, Math.min(config.startIndex || 0, config.questions.length - 1)),
    answers: config.initialAnswers || {},
    draftMulti: {},
    exam: config.exam || null
  };

  $('chk-auto-next').checked = storage.getSetting('autoNext');

  if (uiState.session.mode === 'exam' && uiState.session.exam) {
    startExamTimer();
  }

  renderQuizView();
  showView('quiz');
}

function startSequentialAll() {
  const qs = bank.getAllQuestions();
  startSession({
    mode: 'sequential',
    title: '顺序练习',
    scopeKey: 'all',
    usePersistedProgress: true,
    questions: qs,
    startIndex: findResumeIndex(qs, 'all')
  });
}

function startRandomAll() {
  startSession({
    mode: 'random',
    title: '随机刷题',
    usePersistedProgress: false,
    questions: shuffleArray(bank.getAllQuestions())
  });
}

async function startCategoryPractice(catMeta, isRandom) {
  const qs = await bank.loadCategory(catMeta.categoryId);
  if (!qs || qs.length === 0) {
    showToast('该分类暂无题目');
    return;
  }
  if (isRandom) {
    startSession({
      mode: 'random',
      title: `${catMeta.shortName || catMeta.category} · 随机`,
      usePersistedProgress: false,
      questions: shuffleArray(qs)
    });
  } else {
    startSession({
      mode: 'category',
      title: catMeta.shortName || catMeta.category,
      scopeKey: catMeta.categoryId,
      usePersistedProgress: true,
      questions: qs,
      startIndex: findResumeIndex(qs, catMeta.categoryId)
    });
  }
}

function startWrongBook() {
  const qs = bank.getQuestionsByIds(storage.getWrongIds());
  if (qs.length === 0) {
    showToast('错题本为空，太棒了！');
    return;
  }
  startSession({
    mode: 'wrong',
    title: '错题本重练',
    usePersistedProgress: false,
    questions: qs
  });
}

function startFavorites() {
  const qs = bank.getQuestionsByIds(storage.getFavoriteIds());
  if (qs.length === 0) {
    showToast('收藏夹为空，答题时可点击右上角星标收藏');
    return;
  }
  startSession({
    mode: 'favorite',
    title: '收藏夹练习',
    usePersistedProgress: false,
    questions: qs
  });
}

// =========================================================================
// 模拟考试
// =========================================================================
function updateExamCustomMax() {
  const total = bank.getAllQuestions().length || 292;
  const input = $('exam-custom-count');
  input.max = String(total);
  if (Number(input.value) > total) input.value = String(total);
}

function startMockExam() {
  const totalAvailable = bank.getAllQuestions().length;
  let count = parseInt($('exam-custom-count').value, 10);
  if (Number.isNaN(count) || count < 1) count = Math.min(100, totalAvailable);
  count = Math.min(count, totalAvailable);

  const durationMin = parseInt($('exam-duration-select').value, 10) || 60;
  const passScore = parseInt($('exam-pass-select').value, 10) || 80;
  const examQuestions = bank.sample(count);

  closeModal('modal-exam-config');

  startSession({
    mode: 'exam',
    title: '模拟考试',
    usePersistedProgress: false,
    questions: examQuestions,
    exam: {
      totalSeconds: durationMin * 60,
      remainingSeconds: durationMin * 60,
      passScore
    }
  });
}

function startExamTimer() {
  clearExamTimer();
  updateExamTimerDisplay();
  uiState.examTimerId = setInterval(() => {
    if (!uiState.session || uiState.session.mode !== 'exam' || !uiState.session.exam) {
      clearExamTimer();
      return;
    }
    uiState.session.exam.remainingSeconds -= 1;
    updateExamTimerDisplay();
    if (uiState.session.exam.remainingSeconds <= 0) {
      clearExamTimer();
      showToast('考试时间到，已自动交卷');
      finalizeExam();
    }
  }, 1000);
}

function updateExamTimerDisplay() {
  const timerEl = $('exam-timer');
  if (!uiState.session || uiState.session.mode !== 'exam' || !uiState.session.exam) {
    timerEl.classList.add('hidden');
    return;
  }
  const rem = uiState.session.exam.remainingSeconds;
  timerEl.classList.remove('hidden');
  timerEl.textContent = formatDuration(rem);
  timerEl.classList.toggle('is-urgent', rem <= 300);
}

function promptSubmitExam() {
  if (!uiState.session || uiState.session.mode !== 'exam') return;
  const total = uiState.session.questions.length;
  const answered = uiState.session.questions.filter((q) => {
    const rec = uiState.session.answers[q.id];
    return rec && normalizeSelected(rec.selected).length > 0;
  }).length;
  const unanswered = total - answered;
  const desc =
    unanswered > 0
      ? `当前还有 ${unanswered} 道题未作答，确定现在交卷并查看成绩吗？`
      : `全部 ${total} 道题均已作答，确定交卷并查看成绩吗？`;
  showConfirm(
    '确认交卷',
    desc,
    '确认交卷',
    () => {
      closeModal('modal-sheet');
      finalizeExam();
    },
    false
  );
}

function finalizeExam() {
  if (!uiState.session || uiState.session.mode !== 'exam') return;
  clearExamTimer();

  const sess = uiState.session;
  const total = sess.questions.length;
  const usedSeconds = Math.min(
    sess.exam.totalSeconds,
    Math.max(1, sess.exam.totalSeconds - sess.exam.remainingSeconds)
  );

  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const gradedAnswers = {};

  sess.questions.forEach((q) => {
    const rec = sess.answers[q.id];
    const sel = rec ? normalizeSelected(rec.selected) : [];
    if (sel.length === 0) {
      unansweredCount += 1;
      gradedAnswers[q.id] = { selected: [], isCorrect: false, unanswered: true, submitted: true };
    } else {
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
      } else {
        wrongCount += 1;
        storage.addWrong(q.id);
      }
      storage.recordAnswer(q.id, savedSel, ok);
    }
  });

  const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const passed = score >= sess.exam.passScore;

  uiState.examResult = {
    questions: sess.questions,
    answers: gradedAnswers,
    score,
    passScore: sess.exam.passScore,
    passed,
    correctCount,
    wrongCount,
    unansweredCount,
    usedSeconds
  };

  renderExamResult();
  showView('result');
}

function renderExamResult() {
  const res = uiState.examResult;
  if (!res) return;

  const badge = $('result-pass-badge');
  badge.textContent = res.passed ? '成绩合格' : '暂未及格';
  badge.className = `result-badge ${res.passed ? 'is-pass' : 'is-fail'}`;

  $('result-score').textContent = String(res.score);
  $('result-pass-line').textContent = `共 ${res.questions.length} 题 · 满分 100 分 · 及格线 ${res.passScore} 分`;
  $('result-subtitle').textContent = `用时 ${formatDuration(res.usedSeconds)}`;
  $('result-correct').textContent = String(res.correctCount);
  $('result-wrong').textContent = String(res.wrongCount);
  $('result-unanswered').textContent = String(res.unansweredCount);
  $('result-time').textContent = formatDuration(res.usedSeconds);

  const wrongOrBlank = res.questions.filter((q) => !res.answers[q.id].isCorrect);
  const reviewWrongBtn = $('btn-review-wrong');
  reviewWrongBtn.disabled = wrongOrBlank.length === 0;
  reviewWrongBtn.textContent =
    wrongOrBlank.length > 0 ? `查看错题与未答题（${wrongOrBlank.length} 题）` : '全部答对，无错题';

  const grid = $('result-sheet-grid');
  grid.innerHTML = '';
  res.questions.forEach((q, idx) => {
    const rec = res.answers[q.id];
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'sheet-cell';
    if (rec.isCorrect) cell.classList.add('is-correct');
    else if (!rec.unanswered) cell.classList.add('is-wrong');
    cell.textContent = String(idx + 1);
    cell.addEventListener('click', () => startExamReview(false, idx));
    grid.appendChild(cell);
  });
}

function startExamReview(onlyWrong, startIndex = 0) {
  const res = uiState.examResult;
  if (!res) return;
  const qs = onlyWrong
    ? res.questions.filter((q) => !res.answers[q.id].isCorrect)
    : res.questions.slice();
  if (qs.length === 0) {
    showToast('没有错题需要检视');
    return;
  }
  startSession({
    mode: 'exam-review',
    title: onlyWrong ? '考后错题解析' : '模拟考试解析',
    usePersistedProgress: false,
    questions: qs,
    startIndex,
    initialAnswers: res.answers
  });
}

// =========================================================================
// 答题视图渲染与判题
// =========================================================================
function getAnswerRecord(q) {
  const sess = uiState.session;
  if (!sess) return null;
  if (sess.usePersistedProgress) {
    const rec = storage.getProgress(q.id);
    return rec ? { ...rec, submitted: true } : null;
  }
  return sess.answers[q.id] || null;
}

function renderQuizView() {
  const sess = uiState.session;
  if (!sess || sess.questions.length === 0) return;

  const q = sess.questions[sess.index];
  const total = sess.questions.length;
  const num = sess.index + 1;

  if (sess.scopeKey) {
    storage.setLastIndex(sess.scopeKey, sess.index);
  }

  $('quiz-mode-title').textContent = sess.title;
  $('quiz-sub-status').textContent = `第 ${num} / ${total} 题`;
  $('quiz-progress-fill').style.width = `${Math.round((num / total) * 100)}%`;

  const isExam = sess.mode === 'exam';
  const isReview = sess.mode === 'exam-review';

  $('btn-exam-submit-top').classList.toggle('hidden', !isExam);
  updateExamTimerDisplay();

  const isFav = storage.isFavorite(q.id);
  const favBtn = $('btn-toggle-fav');
  favBtn.classList.toggle('is-active-fav', isFav);
  favBtn.setAttribute('aria-label', isFav ? '取消收藏' : '收藏题目');

  const helperBar = $('quiz-helper-bar');
  helperBar.classList.toggle('hidden', isExam || isReview);
  $('wrap-auto-next').classList.toggle('hidden', isExam || isReview);
  $('btn-remove-wrong').classList.toggle('hidden', sess.mode !== 'wrong');

  const resetBtn = $('btn-reset-current');
  if (sess.mode === 'wrong') {
    resetBtn.textContent = '清空错题本';
    resetBtn.classList.remove('hidden');
  } else if (sess.usePersistedProgress) {
    resetBtn.textContent = '清空当前进度';
    resetBtn.classList.remove('hidden');
  } else {
    resetBtn.classList.add('hidden');
  }

  $('q-type-badge').textContent = getQuestionTypeLabel(q);
  $('q-cat-badge').textContent = bank.getCategoryShortName(q);
  $('q-wrong-badge').classList.toggle('hidden', !storage.isWrong(q.id));
  $('q-stem').textContent = `${num}. ${q.question}`;

  const rec = getAnswerRecord(q);
  const isSubmitted = Boolean(rec && rec.submitted);
  const isMultiple = q.type === 'multiple';
  const correctKeys = getCorrectKeys(q);
  const selectedKeys = isSubmitted
    ? normalizeSelected(rec.selected)
    : isExam
    ? normalizeSelected(rec && rec.selected)
    : isMultiple
    ? normalizeSelected(sess.draftMulti[q.id])
    : [];

  const optionsEl = $('q-options');
  optionsEl.innerHTML = '';

  getOptionKeys(q).forEach((key) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    if (isMultiple) btn.classList.add('is-multi');
    btn.dataset.optKey = key;

    const isKeySelected = selectedKeys.includes(key);
    const isKeyCorrect = correctKeys.includes(key);

    if (isSubmitted && !isExam) {
      btn.disabled = true;
      if (isKeyCorrect) btn.classList.add('is-correct');
      else if (isKeySelected && !isKeyCorrect) btn.classList.add('is-wrong');
    } else if (isKeySelected) {
      btn.classList.add('is-selected');
    }

    const displayKey = q.type === 'judge' ? (key === 'T' ? '✓' : '✗') : key;
    btn.innerHTML = `
      <span class="option-key">${escapeHtml(displayKey)}</span>
      <span class="option-text">${escapeHtml(q.options[key])}</span>
    `;

    btn.addEventListener('click', () => handleOptionSelect(key));
    optionsEl.appendChild(btn);
  });

  const multiWrap = $('q-multi-actions');
  const showMultiSubmit = isMultiple && !isExam && !isSubmitted;
  multiWrap.classList.toggle('hidden', !showMultiSubmit);
  if (showMultiSubmit) {
    $('btn-submit-multi').disabled = selectedKeys.length === 0;
  }

  const fbEl = $('q-feedback');
  if (isSubmitted && !isExam) {
    fbEl.classList.remove('hidden', 'is-correct', 'is-wrong');
    fbEl.classList.add(rec.isCorrect ? 'is-correct' : 'is-wrong');
    $('q-feedback-head').textContent = rec.unanswered
      ? '未作答'
      : rec.isCorrect
      ? '回答正确'
      : '回答错误';
    $('q-feedback-answer').textContent = `正确答案：${getCorrectAnswerText(q)}`;

    const expText = getExplanationText(q);
    const expEl = $('q-feedback-explanation');
    if (expText) {
      const label = getExplanationLabel(q);
      expEl.innerHTML = `<span class="exp-label">${escapeHtml(label)}：</span>${escapeHtml(expText)}`;
      expEl.classList.remove('hidden');
    } else {
      expEl.classList.add('hidden');
    }
  } else {
    fbEl.classList.add('hidden');
  }

  $('btn-prev-q').disabled = sess.index === 0;
  const nextBtn = $('btn-next-q');
  if (isExam && sess.index === total - 1) {
    nextBtn.textContent = '交卷';
    nextBtn.disabled = false;
  } else {
    nextBtn.textContent = sess.index === total - 1 ? '已是末题' : '下一题';
    nextBtn.disabled = sess.index === total - 1;
  }
  $('sheet-btn-label').textContent = `${num}/${total}`;
}

function handleOptionSelect(key) {
  const sess = uiState.session;
  if (!sess) return;
  const q = sess.questions[sess.index];
  if (!q) return;

  clearAutoNextTimer();

  if (sess.mode === 'exam') {
    if (q.type === 'multiple') {
      const cur = normalizeSelected(sess.answers[q.id] && sess.answers[q.id].selected);
      const next = cur.includes(key) ? cur.filter((k) => k !== key) : cur.concat(key).sort();
      sess.answers[q.id] = { selected: next, submitted: false };
    } else {
      sess.answers[q.id] = { selected: key, submitted: false };
    }
    renderQuizView();
    return;
  }

  const existing = getAnswerRecord(q);
  if (existing && existing.submitted) return;

  if (q.type === 'multiple') {
    const cur = normalizeSelected(sess.draftMulti[q.id]);
    sess.draftMulti[q.id] = cur.includes(key) ? cur.filter((k) => k !== key) : cur.concat(key).sort();
    renderQuizView();
    return;
  }

  gradeQuestion(q, key);
}

function submitMultipleAnswer() {
  const sess = uiState.session;
  if (!sess || sess.mode === 'exam') return;
  const q = sess.questions[sess.index];
  if (!q || q.type !== 'multiple') return;
  const chosen = normalizeSelected(sess.draftMulti[q.id]);
  if (chosen.length === 0) return;
  gradeQuestion(q, chosen);
}

function gradeQuestion(q, selected) {
  const sess = uiState.session;
  if (!sess) return;

  const ok = isAnswerCorrect(q, selected);
  if (!sess.usePersistedProgress) {
    sess.answers[q.id] = {
      selected,
      isCorrect: ok,
      updatedAt: Date.now(),
      submitted: true
    };
  }
  storage.recordAnswer(q.id, selected, ok);

  if (!ok) {
    storage.addWrong(q.id);
  } else if (sess.mode === 'wrong' && storage.getSetting('removeWrongOnCorrect')) {
    if (storage.removeWrong(q.id)) {
      showToast('答对了，已自动移出错题本');
    }
  }

  renderQuizView();

  if (ok && storage.getSetting('autoNext') && sess.index < sess.questions.length - 1) {
    clearAutoNextTimer();
    uiState.autoNextTimerId = setTimeout(() => {
      if (uiState.currentView === 'quiz' && uiState.session === sess && sess.index < sess.questions.length - 1) {
        sess.index += 1;
        renderQuizView();
      }
    }, 480);
  }
}

function navigateQuestion(delta) {
  const sess = uiState.session;
  if (!sess) return;
  clearAutoNextTimer();
  const nextIdx = sess.index + delta;
  if (nextIdx < 0 || nextIdx >= sess.questions.length) return;
  sess.index = nextIdx;
  renderQuizView();
}

// =========================================================================
// 答题卡弹窗
// =========================================================================
function openAnswerSheet() {
  const sess = uiState.session;
  if (!sess) return;

  const isExam = sess.mode === 'exam';
  let correctCnt = 0;
  let wrongCnt = 0;
  let selectedCnt = 0;
  let unansweredCnt = 0;

  const grid = $('sheet-grid');
  grid.innerHTML = '';

  sess.questions.forEach((q, idx) => {
    const rec = getAnswerRecord(q);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'sheet-cell';
    if (idx === sess.index) cell.classList.add('is-current');

    if (isExam) {
      const hasSel = rec && normalizeSelected(rec.selected).length > 0;
      if (hasSel) {
        cell.classList.add('is-selected');
        selectedCnt += 1;
      } else {
        unansweredCnt += 1;
      }
    } else if (rec && rec.submitted && !rec.unanswered) {
      if (rec.isCorrect) {
        cell.classList.add('is-correct');
        correctCnt += 1;
      } else {
        cell.classList.add('is-wrong');
        wrongCnt += 1;
      }
    } else {
      unansweredCnt += 1;
    }

    cell.textContent = String(idx + 1);
    cell.addEventListener('click', () => {
      clearAutoNextTimer();
      sess.index = idx;
      closeModal('modal-sheet');
      renderQuizView();
    });
    grid.appendChild(cell);
  });

  const legend = $('sheet-legend');
  if (isExam) {
    legend.innerHTML = `
      <span class="legend-item"><span class="legend-dot is-selected"></span>已答 ${selectedCnt}</span>
      <span class="legend-item"><span class="legend-dot"></span>未答 ${unansweredCnt}</span>
    `;
  } else {
    legend.innerHTML = `
      <span class="legend-item"><span class="legend-dot is-correct"></span>答对 ${correctCnt}</span>
      <span class="legend-item"><span class="legend-dot is-wrong"></span>答错 ${wrongCnt}</span>
      <span class="legend-item"><span class="legend-dot"></span>未答 ${unansweredCnt}</span>
    `;
  }

  $('sheet-footer').classList.toggle('hidden', !isExam);
  openModal('modal-sheet');
}

// =========================================================================
// 搜题 / 背题模式
// =========================================================================
function populateSearchCategoryFilter() {
  const select = $('search-cat-filter');
  select.innerHTML = '<option value="all">全部分类</option>';
  bank.getCategories().forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat.categoryId;
    opt.textContent = cat.shortName || cat.category;
    select.appendChild(opt);
  });
}

function openSearchView() {
  uiState.searchRevealed.clear();
  renderSearchResults();
  showView('search');
}

function renderSearchResults() {
  const keyword = $('search-input').value.trim();
  const categoryId = $('search-cat-filter').value;
  const type = $('search-type-filter').value;
  const showAllAnswers = $('chk-show-all-answers').checked;

  $('btn-clear-search').classList.toggle('hidden', keyword.length === 0);

  const filtered = bank.search({ keyword, categoryId, type });
  uiState.lastFilteredQuestions = filtered;

  $('search-count-sub').textContent = `匹配 ${filtered.length} / ${bank.getAllQuestions().length} 题`;
  $('btn-practice-filtered').disabled = filtered.length === 0;

  const container = $('search-results');
  container.innerHTML = '';

  if (filtered.length === 0) {
    container.innerHTML = '<div class="glass-card search-empty">未找到匹配的题目，请尝试更换关键词或筛选条件。</div>';
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach((q, idx) => {
    const revealed = showAllAnswers || uiState.searchRevealed.has(q.id);
    const correctKeys = getCorrectKeys(q);
    const isFav = storage.isFavorite(q.id);
    const expText = getExplanationText(q);

    const item = document.createElement('article');
    item.className = 'glass-card glass-reading search-item';

    const optionsHtml = getOptionKeys(q)
      .map((k) => {
        const isAns = revealed && correctKeys.includes(k);
        const keyLabel = q.type === 'judge' ? (k === 'T' ? '✓' : '✗') : `${k}.`;
        return `
          <div class="search-opt ${isAns ? 'is-answer' : ''}">
            <span class="search-opt-key">${escapeHtml(keyLabel)}</span>
            <span>${highlightText(q.options[k], keyword)}</span>
          </div>
        `;
      })
      .join('');

    const expLabel = getExplanationLabel(q);
    const answerBlockHtml = revealed
      ? `<div class="search-answer-bar">
           <div>正确答案：${escapeHtml(getCorrectAnswerText(q))}</div>
           ${expText ? `<div class="search-exp"><span class="exp-label">${escapeHtml(expLabel)}：</span>${escapeHtml(expText)}</div>` : ''}
         </div>`
      : `<button type="button" class="btn btn-glass search-reveal-btn" data-reveal-id="${escapeHtml(q.id)}">查看答案</button>`;

    item.innerHTML = `
      <div class="search-item-head">
        <div class="search-item-badges">
          <span class="search-q-num">#${idx + 1}</span>
          <span class="badge badge-type">${escapeHtml(getQuestionTypeLabel(q))}</span>
          <span class="badge badge-cat">${escapeHtml(bank.getCategoryShortName(q))}</span>
        </div>
        <button type="button" class="glass-icon-btn ${isFav ? 'is-active-fav' : ''}" data-search-fav="${escapeHtml(q.id)}" aria-label="${isFav ? '取消收藏' : '收藏题目'}">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
        </button>
      </div>
      <h3 class="search-stem">${highlightText(q.question, keyword)}</h3>
      <div class="search-options">${optionsHtml}</div>
      ${answerBlockHtml}
    `;

    const favBtn = item.querySelector('[data-search-fav]');
    favBtn.addEventListener('click', () => {
      const added = storage.toggleFavorite(q.id);
      favBtn.classList.toggle('is-active-fav', added);
      showToast(added ? '已加入收藏夹' : '已取消收藏');
    });

    const revealBtn = item.querySelector('[data-reveal-id]');
    if (revealBtn) {
      revealBtn.addEventListener('click', () => {
        uiState.searchRevealed.add(q.id);
        renderSearchResults();
      });
    }

    fragment.appendChild(item);
  });

  container.appendChild(fragment);
}

// =========================================================================
// 返回与重置
// =========================================================================
function goHomeFromQuiz() {
  if (uiState.session && uiState.session.mode === 'exam') {
    showConfirm(
      '退出模拟考试',
      '当前考试尚未交卷，返回首页将放弃本次考试进度，确认退出吗？',
      '退出考试',
      () => {
        clearExamTimer();
        uiState.session = null;
        renderHome();
        showView('home');
      },
      true
    );
    return;
  }

  if (uiState.session && uiState.session.mode === 'exam-review' && uiState.examResult) {
    uiState.session = null;
    renderExamResult();
    showView('result');
    return;
  }

  uiState.session = null;
  renderHome();
  showView('home');
}

function handleResetCurrentProgress() {
  const sess = uiState.session;
  if (!sess) return;

  if (sess.mode === 'wrong') {
    showConfirm(
      '清空错题本',
      `确定要清空错题本中的全部 ${storage.getWrongIds().length} 道错题吗？此操作不可撤销。`,
      '清空错题本',
      () => {
        storage.clearWrong();
        uiState.session = null;
        renderHome();
        showView('home');
        showToast('已清空错题本');
      },
      true
    );
    return;
  }

  if (sess.usePersistedProgress) {
    const label = sess.scopeKey === 'all' ? '全部题目' : `「${sess.title}」`;
    showConfirm(
      '清空当前进度',
      `确定要清空${label}的已答记录并从第 1 题重新开始吗？（不影响收藏夹）`,
      '确认清空',
      () => {
        storage.clearProgress(
          sess.questions.map((q) => q.id),
          sess.scopeKey
        );
        sess.index = 0;
        sess.draftMulti = {};
        renderQuizView();
        showToast('已清空当前进度');
      },
      true
    );
  }
}

// =========================================================================
// 事件绑定与键盘快捷键
// =========================================================================
function bindEvents() {
  $('btn-retry-load').addEventListener('click', initData);

  const dismissWebAppGuide = () => {
    webAppManager.dismiss();
    showToast('已关闭引导，后续不再显示');
  };
  $('btn-dismiss-webapp').addEventListener('click', dismissWebAppGuide);
  $('btn-dismiss-webapp-text').addEventListener('click', dismissWebAppGuide);
  $('btn-install-webapp').addEventListener('click', () => {
    webAppManager.promptInstall();
  });

  ['btn-theme-home', 'btn-theme-quiz', 'btn-theme-result', 'btn-theme-search'].forEach((id) => {
    $(id).addEventListener('click', () => {
      const { effective } = themeManager.toggleQuick();
      showToast(effective === 'dark' ? '已切换为深色模式' : '已切换为浅色模式');
    });
  });

  $('btn-mode-sequential').addEventListener('click', startSequentialAll);
  $('btn-mode-random').addEventListener('click', startRandomAll);
  $('btn-mode-exam').addEventListener('click', () => openModal('modal-exam-config'));
  $('btn-mode-wrong').addEventListener('click', startWrongBook);
  $('btn-mode-favorite').addEventListener('click', startFavorites);
  $('btn-mode-search').addEventListener('click', openSearchView);

  $('btn-quiz-back').addEventListener('click', goHomeFromQuiz);
  $('btn-prev-q').addEventListener('click', () => navigateQuestion(-1));
  $('btn-next-q').addEventListener('click', () => {
    if (uiState.session && uiState.session.mode === 'exam' && uiState.session.index === uiState.session.questions.length - 1) {
      promptSubmitExam();
    } else {
      navigateQuestion(1);
    }
  });
  $('btn-open-sheet').addEventListener('click', openAnswerSheet);
  $('btn-exam-submit-top').addEventListener('click', promptSubmitExam);
  $('btn-sheet-submit-exam').addEventListener('click', promptSubmitExam);
  $('btn-submit-multi').addEventListener('click', submitMultipleAnswer);

  $('btn-toggle-fav').addEventListener('click', () => {
    if (!uiState.session) return;
    const q = uiState.session.questions[uiState.session.index];
    if (!q) return;
    const added = storage.toggleFavorite(q.id);
    renderQuizView();
    showToast(added ? '已加入收藏夹' : '已取消收藏');
  });

  $('chk-auto-next').addEventListener('change', (e) => {
    storage.setSetting('autoNext', e.target.checked);
    $('setting-auto-next').checked = e.target.checked;
    if (!e.target.checked) clearAutoNextTimer();
  });

  $('btn-remove-wrong').addEventListener('click', () => {
    if (!uiState.session || uiState.session.mode !== 'wrong') return;
    const q = uiState.session.questions[uiState.session.index];
    if (!q) return;
    storage.removeWrong(q.id);
    uiState.session.questions.splice(uiState.session.index, 1);
    showToast('已移出错题本');
    if (uiState.session.questions.length === 0) {
      uiState.session = null;
      renderHome();
      showView('home');
    } else {
      if (uiState.session.index >= uiState.session.questions.length) {
        uiState.session.index = uiState.session.questions.length - 1;
      }
      renderQuizView();
    }
  });

  $('btn-reset-current').addEventListener('click', handleResetCurrentProgress);

  $('exam-count-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const total = bank.getAllQuestions().length;
    const val = chip.dataset.count;
    const num = val === 'all' ? total : parseInt(val, 10);
    $('exam-custom-count').value = String(Math.min(num, total));
    document.querySelectorAll('#exam-count-chips .chip').forEach((c) => {
      c.classList.toggle('active', c === chip);
    });
  });

  $('exam-custom-count').addEventListener('input', () => {
    const total = bank.getAllQuestions().length;
    const val = parseInt($('exam-custom-count').value, 10);
    document.querySelectorAll('#exam-count-chips .chip').forEach((c) => {
      const chipNum = c.dataset.count === 'all' ? total : parseInt(c.dataset.count, 10);
      c.classList.toggle('active', chipNum === val);
    });
  });

  $('btn-start-exam').addEventListener('click', startMockExam);

  $('btn-result-home').addEventListener('click', () => {
    renderHome();
    showView('home');
  });
  $('btn-review-wrong').addEventListener('click', () => startExamReview(true, 0));
  $('btn-review-all').addEventListener('click', () => startExamReview(false, 0));
  $('btn-exam-again').addEventListener('click', () => openModal('modal-exam-config'));

  $('btn-search-back').addEventListener('click', () => {
    renderHome();
    showView('home');
  });
  $('search-input').addEventListener('input', renderSearchResults);
  $('btn-clear-search').addEventListener('click', () => {
    $('search-input').value = '';
    renderSearchResults();
    $('search-input').focus();
  });
  $('search-cat-filter').addEventListener('change', renderSearchResults);
  $('search-type-filter').addEventListener('change', renderSearchResults);
  $('chk-show-all-answers').addEventListener('change', renderSearchResults);
  $('btn-practice-filtered').addEventListener('click', () => {
    if (uiState.lastFilteredQuestions.length === 0) return;
    startSession({
      mode: 'filtered',
      title: `筛选练习（${uiState.lastFilteredQuestions.length} 题）`,
      usePersistedProgress: false,
      questions: uiState.lastFilteredQuestions.slice()
    });
  });

  $('btn-open-settings').addEventListener('click', () => {
    $('setting-auto-next').checked = storage.getSetting('autoNext');
    $('setting-remove-wrong').checked = storage.getSetting('removeWrongOnCorrect');
    themeManager.apply();
    openModal('modal-settings');
  });

  $('theme-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    themeManager.setMode(btn.dataset.themeVal);
  });

  $('setting-auto-next').addEventListener('change', (e) => {
    storage.setSetting('autoNext', e.target.checked);
    $('chk-auto-next').checked = e.target.checked;
  });

  $('setting-remove-wrong').addEventListener('change', (e) => {
    storage.setSetting('removeWrongOnCorrect', e.target.checked);
  });

  $('btn-clear-progress').addEventListener('click', () => {
    showConfirm(
      '清空全部答题进度',
      '确定要清空所有分类的答题进度和正确率记录吗？（错题本和收藏夹将保留）',
      '确认清空',
      () => {
        storage.clearProgress();
        closeModal('modal-settings');
        renderHome();
        showToast('已清空全部答题进度');
      },
      true
    );
  });

  $('btn-clear-wrong').addEventListener('click', () => {
    showConfirm(
      '清空错题本',
      `确定要清空错题本中的全部 ${storage.getWrongIds().length} 道题目吗？`,
      '确认清空',
      () => {
        storage.clearWrong();
        closeModal('modal-settings');
        renderHome();
        showToast('已清空错题本');
      },
      true
    );
  });

  $('btn-clear-favorites').addEventListener('click', () => {
    showConfirm(
      '清空收藏夹',
      `确定要清空收藏夹中的全部 ${storage.getFavoriteIds().length} 道题目吗？`,
      '确认清空',
      () => {
        storage.clearFavorites();
        closeModal('modal-settings');
        renderHome();
        showToast('已清空收藏夹');
      },
      true
    );
  });

  $('btn-confirm-cancel').addEventListener('click', () => {
    closeModal('modal-confirm');
    uiState.confirmCallback = null;
  });

  $('btn-confirm-ok').addEventListener('click', () => {
    const cb = uiState.confirmCallback;
    closeModal('modal-confirm');
    uiState.confirmCallback = null;
    if (typeof cb === 'function') cb();
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop && backdrop.id !== 'modal-confirm') {
        backdrop.classList.add('hidden');
      }
    });
  });

  document.addEventListener('keydown', handleKeyDown);
}

function handleKeyDown(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (e.key === 'Escape') {
    if (isAnyModalOpen()) {
      e.preventDefault();
      closeAllModals();
    }
    return;
  }

  if (uiState.currentView !== 'quiz' || !uiState.session) return;

  if (isAnyModalOpen()) {
    if (e.key.toLowerCase() === 'g' && !$('modal-sheet').classList.contains('hidden')) {
      e.preventDefault();
      closeModal('modal-sheet');
    }
    return;
  }

  const sess = uiState.session;
  const q = sess.questions[sess.index];
  if (!q) return;

  const key = e.key;
  const lower = key.toLowerCase();

  if (key === 'ArrowLeft') {
    e.preventDefault();
    navigateQuestion(-1);
    return;
  }
  if (key === 'ArrowRight') {
    e.preventDefault();
    navigateQuestion(1);
    return;
  }
  if (lower === 's') {
    e.preventDefault();
    const added = storage.toggleFavorite(q.id);
    renderQuizView();
    showToast(added ? '已加入收藏夹' : '已取消收藏');
    return;
  }
  if (lower === 'g') {
    e.preventDefault();
    openAnswerSheet();
    return;
  }
  if (key === 'Enter') {
    const rec = getAnswerRecord(q);
    if (q.type === 'multiple' && sess.mode !== 'exam' && !(rec && rec.submitted)) {
      if (normalizeSelected(sess.draftMulti[q.id]).length > 0) {
        e.preventDefault();
        submitMultipleAnswer();
      }
    } else if (rec && rec.submitted && sess.index < sess.questions.length - 1) {
      e.preventDefault();
      navigateQuestion(1);
    }
    return;
  }

  const optKeys = getOptionKeys(q);
  let targetOptKey = null;

  if (q.type === 'judge') {
    if (lower === 't' || lower === 'a' || key === '1') targetOptKey = 'T';
    else if (lower === 'f' || lower === 'b' || key === '2') targetOptKey = 'F';
  } else {
    const upper = key.toUpperCase();
    if (optKeys.includes(upper)) {
      targetOptKey = upper;
    } else if (/^[1-9]$/.test(key)) {
      const idx = parseInt(key, 10) - 1;
      if (idx >= 0 && idx < optKeys.length) {
        targetOptKey = optKeys[idx];
      }
    }
  }

  if (targetOptKey && optKeys.includes(targetOptKey)) {
    e.preventDefault();
    handleOptionSelect(targetOptKey);
  }
}

// =========================================================================
// 启动入口
// =========================================================================
function bootstrap() {
  themeManager.init();
  webAppManager.init();
  bindEvents();
  initData();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
