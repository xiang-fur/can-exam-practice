(() => {
  'use strict';

  const STORAGE_KEY = 'can_exam_practice_v1';

  const ICONS = {
    sun: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>',
    moon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>'
  };

  // =========================================================================
  // 应用状态
  // =========================================================================
  const state = {
    manifest: null,
    allQuestions: [],
    questionMap: new Map(),
    categoryCache: new Map(),
    categoryNameMap: new Map(),
    store: loadStore(),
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

  // =========================================================================
  // DOM 缓存
  // =========================================================================
  const $ = (id) => document.getElementById(id);

  const views = {
    loading: $('loading-view'),
    error: $('error-view'),
    home: $('home-view'),
    quiz: $('quiz-view'),
    result: $('exam-result-view'),
    search: $('search-view')
  };

  // =========================================================================
  // 本地存储 (localStorage)
  // =========================================================================
  function getDefaultStore() {
    return {
      progress: {},
      lastIndex: {},
      wrongIds: [],
      favoriteIds: [],
      settings: {
        autoNext: false,
        removeWrongOnCorrect: true,
        theme: 'system'
      }
    };
  }

  function loadStore() {
    const defaults = getDefaultStore();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        progress: parsed && typeof parsed.progress === 'object' && parsed.progress ? parsed.progress : {},
        lastIndex: parsed && typeof parsed.lastIndex === 'object' && parsed.lastIndex ? parsed.lastIndex : {},
        wrongIds: Array.isArray(parsed && parsed.wrongIds) ? parsed.wrongIds : [],
        favoriteIds: Array.isArray(parsed && parsed.favoriteIds) ? parsed.favoriteIds : [],
        settings: {
          autoNext: Boolean(parsed && parsed.settings && parsed.settings.autoNext),
          removeWrongOnCorrect:
            parsed && parsed.settings && typeof parsed.settings.removeWrongOnCorrect === 'boolean'
              ? parsed.settings.removeWrongOnCorrect
              : true,
          theme:
            parsed && parsed.settings && ['system', 'light', 'dark'].includes(parsed.settings.theme)
              ? parsed.settings.theme
              : 'system'
        }
      };
    } catch (err) {
      console.warn('读取本地存储失败，已使用默认状态:', err);
      return defaults;
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.store));
    } catch (err) {
      console.warn('保存本地存储失败:', err);
    }
  }

  // =========================================================================
  // 工具函数
  // =========================================================================
  function encodeRelativeDataPath(filename) {
    const parts = String(filename).split('/').map((p) => encodeURIComponent(p));
    return `./data/${parts.join('/')}`;
  }

  async function fetchJson(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${url})`);
    }
    return res.json();
  }

  function shuffleArray(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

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
    const regex = new RegExp(`(${escapedKw})`, 'gi');
    return safe.replace(regex, '<mark>$1</mark>');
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
    if (state.toastTimerId) clearTimeout(state.toastTimerId);
    state.toastTimerId = setTimeout(() => {
      el.classList.add('hidden');
    }, 2000);
  }

  function clearAutoNextTimer() {
    if (state.autoNextTimerId) {
      clearTimeout(state.autoNextTimerId);
      state.autoNextTimerId = null;
    }
  }

  function clearExamTimer() {
    if (state.examTimerId) {
      clearInterval(state.examTimerId);
      state.examTimerId = null;
    }
  }

  // =========================================================================
  // 题目结构与判题辅助（支持单选、判断及预留多选）
  // =========================================================================
  function getQuestionTypeLabel(q) {
    if (q.typeLabel) return q.typeLabel;
    if (q.type === 'judge') return '判断题';
    if (q.type === 'multiple') return '多选题';
    return '单选题';
  }

  function getOptionKeys(q) {
    return Object.keys(q.options || {});
  }

  function getCorrectKeys(q) {
    if (q.type === 'multiple') {
      if (Array.isArray(q.answer)) {
        return q.answer.map((k) => String(k).trim().toUpperCase()).filter(Boolean).sort();
      }
      const raw = String(q.answer || '').toUpperCase().trim();
      if (raw.includes(',') || raw.includes(' ')) {
        return raw.split(/[\s,，、]+/).filter(Boolean).sort();
      }
      return raw.split('').filter(Boolean).sort();
    }
    return [String(q.answer)];
  }

  function normalizeSelected(selected) {
    if (Array.isArray(selected)) {
      return selected.map(String).slice().sort();
    }
    if (selected == null || selected === '') return [];
    return [String(selected)];
  }

  function isAnswerCorrect(q, selected) {
    const sel = normalizeSelected(selected);
    const ans = getCorrectKeys(q);
    if (sel.length !== ans.length) return false;
    return sel.every((k, i) => k === ans[i]);
  }

  function getCorrectAnswerText(q) {
    const keys = getCorrectKeys(q);
    const opts = q.options || {};
    if (q.type === 'judge') {
      const k = keys[0];
      return q.answerText || opts[k] || k;
    }
    if (q.type === 'multiple') {
      return keys.map((k) => (opts[k] ? `${k}. ${opts[k]}` : k)).join('；');
    }
    const k = keys[0];
    return opts[k] ? `${k}（${opts[k]}）` : k;
  }

  function getExplanationText(q) {
    return q.explanation || q.analysis || q.explain || q.remark || '';
  }

  function getCategoryShortName(q) {
    if (q.categoryId && state.categoryNameMap.has(q.categoryId)) {
      return state.categoryNameMap.get(q.categoryId);
    }
    return q.category || '未分类';
  }

  // =========================================================================
  // 主题管理（跟随系统 / 浅色 / 深色）
  // =========================================================================
  function getEffectiveTheme() {
    const pref = state.store.settings.theme;
    if (pref === 'light' || pref === 'dark') return pref;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function applyTheme() {
    const pref = state.store.settings.theme;
    if (pref === 'light' || pref === 'dark') {
      document.documentElement.setAttribute('data-theme', pref);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }

    const effective = getEffectiveTheme();
    const iconHtml = effective === 'dark' ? ICONS.sun : ICONS.moon;
    document.querySelectorAll('.theme-icon').forEach((el) => {
      el.innerHTML = iconHtml;
    });

    document.querySelectorAll('#theme-chips .chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.themeVal === pref);
    });
  }

  function toggleThemeQuick() {
    const next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
    state.store.settings.theme = next;
    saveStore();
    applyTheme();
    showToast(next === 'dark' ? '已切换为深色模式' : '已切换为浅色模式');
  }

  // =========================================================================
  // 视图切换与弹窗管理
  // =========================================================================
  function showView(name) {
    clearAutoNextTimer();
    Object.keys(views).forEach((key) => {
      views[key].classList.toggle('hidden', key !== name);
    });
    state.currentView = name;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.add('hidden');
  }

  function isAnyModalOpen() {
    return Boolean(document.querySelector('.modal-backdrop:not(.hidden)'));
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach((el) => {
      el.classList.add('hidden');
    });
    state.confirmCallback = null;
  }

  function showConfirm(title, desc, okText, onConfirm, isDanger = true) {
    $('confirm-title').textContent = title;
    $('confirm-desc').textContent = desc;
    const okBtn = $('btn-confirm-ok');
    okBtn.textContent = okText || '确认';
    okBtn.className = isDanger ? 'btn btn-danger' : 'btn btn-primary';
    state.confirmCallback = onConfirm;
    openModal('modal-confirm');
  }

  // =========================================================================
  // 题库初始化加载
  // =========================================================================
  async function initData() {
    showView('loading');
    try {
      const manifest = await fetchJson('./data/manifest.json');
      if (!manifest || !Array.isArray(manifest.categories)) {
        throw new Error('manifest.json 格式无效');
      }
      state.manifest = manifest;
      state.categoryNameMap.clear();
      manifest.categories.forEach((cat) => {
        state.categoryNameMap.set(cat.categoryId, cat.shortName || cat.category);
      });

      const allFile = manifest.allQuestionsFile || 'all_questions.json';
      const allData = await fetchJson(encodeRelativeDataPath(allFile));
      const questions = Array.isArray(allData) ? allData : allData.questions;
      if (!Array.isArray(questions) || questions.length === 0) {
        throw new Error('all_questions.json 未包含有效题目');
      }

      state.allQuestions = questions;
      state.questionMap.clear();
      questions.forEach((q) => {
        state.questionMap.set(q.id, q);
      });

      // 清理本地存储中已不存在的题目 ID（防止题库更新后残留）
      state.store.wrongIds = state.store.wrongIds.filter((id) => state.questionMap.has(id));
      state.store.favoriteIds = state.store.favoriteIds.filter((id) => state.questionMap.has(id));
      saveStore();

      populateSearchCategoryFilter();
      updateExamCustomMax();
      renderHome();
      showView('home');
    } catch (err) {
      console.error('加载题库失败:', err);
      const isFileProto = window.location.protocol === 'file:';
      $('error-message').textContent = isFileProto
        ? '检测到当前通过 file:// 本地文件方式打开，浏览器已拦截 JSON 读取请求。'
        : `加载题库时发生错误：${err.message || '网络或文件读取失败'}`;
      showView('error');
    }
  }

  async function loadCategoryQuestions(catMeta) {
    if (state.categoryCache.has(catMeta.categoryId)) {
      return state.categoryCache.get(catMeta.categoryId);
    }
    try {
      const data = await fetchJson(encodeRelativeDataPath(catMeta.file));
      const list = Array.isArray(data) ? data : data.questions;
      if (Array.isArray(list) && list.length > 0) {
        state.categoryCache.set(catMeta.categoryId, list);
        return list;
      }
    } catch (err) {
      console.warn(`单独加载分类文件 ${catMeta.file} 失败，回退至总题库筛选:`, err);
    }
    const fallback = state.allQuestions.filter((q) => q.categoryId === catMeta.categoryId);
    state.categoryCache.set(catMeta.categoryId, fallback);
    return fallback;
  }

  // =========================================================================
  // 首页渲染
  // =========================================================================
  function computeStats(questionIds) {
    let answered = 0;
    let correct = 0;
    questionIds.forEach((id) => {
      const rec = state.store.progress[id];
      if (rec) {
        answered += 1;
        if (rec.isCorrect) correct += 1;
      }
    });
    const wrong = answered - correct;
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : null;
    return { total: questionIds.length, answered, correct, wrong, accuracy };
  }

  function renderHome() {
    const m = state.manifest;
    if (!m) return;

    $('app-title').textContent = '广州白云机场长期证考试刷题';
    $('app-subtitle').textContent = `${m.title || ''} · ${m.subject || ''}`.replace(/^ · | · $/g, '');

    const allIds = state.allQuestions.map((q) => q.id);
    const stats = computeStats(allIds);
    const pct = stats.total > 0 ? Math.round((stats.answered / stats.total) * 100) : 0;

    $('stat-answered').textContent = String(stats.answered);
    $('stat-total').textContent = String(stats.total);
    $('stat-accuracy').textContent = stats.accuracy === null ? '--' : `${stats.accuracy}%`;
    $('stat-progress-fill').style.width = `${pct}%`;
    $('stat-progress-track').setAttribute('aria-valuenow', String(pct));

    const singleCount = (m.totalCounts && m.totalCounts.single) || state.allQuestions.filter((q) => q.type === 'single').length;
    const judgeCount = (m.totalCounts && m.totalCounts.judge) || state.allQuestions.filter((q) => q.type === 'judge').length;
    const multiCount = state.allQuestions.filter((q) => q.type === 'multiple').length;
    const breakdownParts = [`单选 ${singleCount}`, `判断 ${judgeCount}`];
    if (multiCount > 0) breakdownParts.push(`多选 ${multiCount}`);
    $('stat-bank-breakdown').textContent = breakdownParts.join(' · ');
    $('stat-correct-detail').textContent = `答对 ${stats.correct} · 答错 ${stats.wrong}`;

    const lastAllIdx = state.store.lastIndex.all || 0;
    $('meta-sequential').textContent =
      stats.answered > 0 ? `上次练至第 ${Math.min(lastAllIdx + 1, stats.total)} 题` : `共 ${stats.total} 题按序练习`;

    $('badge-wrong-count').textContent = String(state.store.wrongIds.length);
    $('badge-fav-count').textContent = String(state.store.favoriteIds.length);
    $('category-count-hint').textContent = `共 ${m.categories.length} 个分类`;

    const listEl = $('category-list');
    listEl.innerHTML = '';

    m.categories.forEach((cat, idx) => {
      const catQuestions = state.allQuestions.filter((q) => q.categoryId === cat.categoryId);
      const catStats = computeStats(catQuestions.map((q) => q.id));
      const catPct = catStats.total > 0 ? Math.round((catStats.answered / catStats.total) * 100) : 0;
      const accText = catStats.accuracy === null ? '未开始' : `正确率 ${catStats.accuracy}%`;
      const sCount = (cat.counts && cat.counts.single) || 0;
      const jCount = (cat.counts && cat.counts.judge) || 0;
      const tCount = (cat.counts && cat.counts.total) || catStats.total;

      const card = document.createElement('div');
      card.className = 'cat-card';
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
          <button type="button" class="btn btn-secondary" data-cat-rand="${escapeHtml(cat.categoryId)}">随机刷题</button>
        </div>
      `;

      card.querySelector('[data-cat-seq]').addEventListener('click', () => startCategoryPractice(cat, false));
      card.querySelector('[data-cat-rand]').addEventListener('click', () => startCategoryPractice(cat, true));
      listEl.appendChild(card);
    });
  }

  // =========================================================================
  // 启动各类练习 / 考试会话
  // =========================================================================
  function findResumeIndex(questions, scopeKey) {
    const savedIdx = state.store.lastIndex[scopeKey];
    if (typeof savedIdx === 'number' && savedIdx >= 0 && savedIdx < questions.length) {
      return savedIdx;
    }
    const firstUnanswered = questions.findIndex((q) => !state.store.progress[q.id]);
    return firstUnanswered >= 0 ? firstUnanswered : 0;
  }

  function startSession(config) {
    clearExamTimer();
    clearAutoNextTimer();

    if (!config.questions || config.questions.length === 0) {
      showToast('当前没有可练习的题目');
      return;
    }

    state.session = {
      mode: config.mode, // 'sequential' | 'category' | 'random' | 'wrong' | 'favorite' | 'filtered' | 'exam' | 'exam-review'
      title: config.title,
      scopeKey: config.scopeKey || null, // 若存在，同步记录 lastIndex 和读取 store.progress
      usePersistedProgress: Boolean(config.usePersistedProgress),
      questions: config.questions,
      index: Math.max(0, Math.min(config.startIndex || 0, config.questions.length - 1)),
      answers: config.initialAnswers || {}, // { [qid]: { selected, isCorrect, submitted } }
      draftMulti: {}, // { [qid]: string[] } 多选临时勾选
      exam: config.exam || null
    };

    $('chk-auto-next').checked = state.store.settings.autoNext;

    if (state.session.mode === 'exam' && state.session.exam) {
      startExamTimer();
    }

    renderQuizView();
    showView('quiz');
  }

  function startSequentialAll() {
    const qs = state.allQuestions.slice();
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
      questions: shuffleArray(state.allQuestions)
    });
  }

  async function startCategoryPractice(catMeta, isRandom) {
    const qs = await loadCategoryQuestions(catMeta);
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
    const qs = state.store.wrongIds
      .map((id) => state.questionMap.get(id))
      .filter(Boolean);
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
    const qs = state.store.favoriteIds
      .map((id) => state.questionMap.get(id))
      .filter(Boolean);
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
  // 模拟考试配置、计时、交卷与成绩页
  // =========================================================================
  function updateExamCustomMax() {
    const total = state.allQuestions.length || 292;
    const input = $('exam-custom-count');
    input.max = String(total);
    if (Number(input.value) > total) input.value = String(total);
  }

  function startMockExam() {
    const totalAvailable = state.allQuestions.length;
    let count = parseInt($('exam-custom-count').value, 10);
    if (Number.isNaN(count) || count < 1) count = Math.min(100, totalAvailable);
    count = Math.min(count, totalAvailable);

    const durationMin = parseInt($('exam-duration-select').value, 10) || 60;
    const passScore = parseInt($('exam-pass-select').value, 10) || 80;
    const examQuestions = shuffleArray(state.allQuestions).slice(0, count);

    closeModal('modal-exam-config');

    startSession({
      mode: 'exam',
      title: '模拟考试',
      usePersistedProgress: false,
      questions: examQuestions,
      exam: {
        totalSeconds: durationMin * 60,
        remainingSeconds: durationMin * 60,
        startedAt: Date.now(),
        passScore
      }
    });
  }

  function startExamTimer() {
    clearExamTimer();
    updateExamTimerDisplay();
    state.examTimerId = setInterval(() => {
      if (!state.session || state.session.mode !== 'exam' || !state.session.exam) {
        clearExamTimer();
        return;
      }
      state.session.exam.remainingSeconds -= 1;
      updateExamTimerDisplay();
      if (state.session.exam.remainingSeconds <= 0) {
        clearExamTimer();
        showToast('考试时间到，已自动交卷');
        finalizeExam();
      }
    }, 1000);
  }

  function updateExamTimerDisplay() {
    const timerEl = $('exam-timer');
    if (!state.session || state.session.mode !== 'exam' || !state.session.exam) {
      timerEl.classList.add('hidden');
      return;
    }
    const rem = state.session.exam.remainingSeconds;
    timerEl.classList.remove('hidden');
    timerEl.textContent = formatDuration(rem);
    timerEl.classList.toggle('is-urgent', rem <= 300);
  }

  function promptSubmitExam() {
    if (!state.session || state.session.mode !== 'exam') return;
    const total = state.session.questions.length;
    const answered = state.session.questions.filter((q) => {
      const rec = state.session.answers[q.id];
      return rec && normalizeSelected(rec.selected).length > 0;
    }).length;
    const unanswered = total - answered;
    const desc =
      unanswered > 0
        ? `当前还有 ${unanswered} 道题未作答，确定现在交卷并查看成绩吗？`
        : `全部 ${total} 道题均已作答，确定交卷并查看成绩吗？`;
    showConfirm('确认交卷', desc, '确认交卷', () => {
      closeModal('modal-sheet');
      finalizeExam();
    }, false);
  }

  function finalizeExam() {
    if (!state.session || state.session.mode !== 'exam') return;
    clearExamTimer();

    const sess = state.session;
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
        gradedAnswers[q.id] = {
          selected: q.type === 'multiple' ? sel : sel[0],
          isCorrect: ok,
          unanswered: false,
          submitted: true
        };
        if (ok) {
          correctCount += 1;
        } else {
          wrongCount += 1;
          addWrongId(q.id);
        }
        state.store.progress[q.id] = {
          selected: q.type === 'multiple' ? sel : sel[0],
          isCorrect: ok,
          updatedAt: Date.now()
        };
      }
    });

    saveStore();

    const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const passed = score >= sess.exam.passScore;

    state.examResult = {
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
    const res = state.examResult;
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
      wrongOrBlank.length > 0
        ? `查看错题与未答题（${wrongOrBlank.length} 题）`
        : '全部答对，无错题';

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
    const res = state.examResult;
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
  // 错题本与收藏夹数据操作
  // =========================================================================
  function addWrongId(qid) {
    if (!state.store.wrongIds.includes(qid)) {
      state.store.wrongIds.unshift(qid);
    }
  }

  function removeWrongId(qid) {
    const idx = state.store.wrongIds.indexOf(qid);
    if (idx >= 0) {
      state.store.wrongIds.splice(idx, 1);
      return true;
    }
    return false;
  }

  function toggleFavorite(qid) {
    const idx = state.store.favoriteIds.indexOf(qid);
    if (idx >= 0) {
      state.store.favoriteIds.splice(idx, 1);
      saveStore();
      return false;
    }
    state.store.favoriteIds.unshift(qid);
    saveStore();
    return true;
  }

  // =========================================================================
  // 答题视图渲染与交互
  // =========================================================================
  function getAnswerRecord(q) {
    const sess = state.session;
    if (!sess) return null;
    if (sess.usePersistedProgress) {
      const rec = state.store.progress[q.id];
      return rec ? { ...rec, submitted: true } : null;
    }
    return sess.answers[q.id] || null;
  }

  function renderQuizView() {
    const sess = state.session;
    if (!sess || sess.questions.length === 0) return;

    const q = sess.questions[sess.index];
    const total = sess.questions.length;
    const num = sess.index + 1;

    // 记住顺序模式进度位置
    if (sess.scopeKey) {
      state.store.lastIndex[sess.scopeKey] = sess.index;
      saveStore();
    }

    // 顶部标题与进度
    $('quiz-mode-title').textContent = sess.title;
    $('quiz-sub-status').textContent = `第 ${num} / ${total} 题`;
    $('quiz-progress-fill').style.width = `${Math.round((num / total) * 100)}%`;

    const isExam = sess.mode === 'exam';
    const isReview = sess.mode === 'exam-review';

    $('btn-exam-submit-top').classList.toggle('hidden', !isExam);
    updateExamTimerDisplay();

    // 收藏按钮状态
    const isFav = state.store.favoriteIds.includes(q.id);
    const favBtn = $('btn-toggle-fav');
    favBtn.classList.toggle('is-active-fav', isFav);
    favBtn.setAttribute('aria-label', isFav ? '取消收藏' : '收藏题目');

    // 辅助栏控制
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

    // 题目标签与题干
    $('q-type-badge').textContent = getQuestionTypeLabel(q);
    $('q-cat-badge').textContent = getCategoryShortName(q);
    $('q-wrong-badge').classList.toggle('hidden', !state.store.wrongIds.includes(q.id));
    $('q-stem').textContent = `${num}. ${q.question}`;

    // 选项渲染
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
        if (isKeyCorrect) {
          btn.classList.add('is-correct');
        } else if (isKeySelected && !isKeyCorrect) {
          btn.classList.add('is-wrong');
        }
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

    // 多选题提交按钮（仅非考试模式且未提交时显示）
    const multiWrap = $('q-multi-actions');
    const showMultiSubmit = isMultiple && !isExam && !isSubmitted;
    multiWrap.classList.toggle('hidden', !showMultiSubmit);
    if (showMultiSubmit) {
      $('btn-submit-multi').disabled = selectedKeys.length === 0;
    }

    // 判题反馈区
    const fbEl = $('q-feedback');
    if (isSubmitted && !isExam) {
      fbEl.classList.remove('hidden', 'is-correct', 'is-wrong');
      fbEl.classList.add(rec.isCorrect ? 'is-correct' : 'is-wrong');
      if (rec.unanswered) {
        $('q-feedback-head').textContent = '未作答';
      } else {
        $('q-feedback-head').textContent = rec.isCorrect ? '回答正确' : '回答错误';
      }
      $('q-feedback-answer').textContent = `正确答案：${getCorrectAnswerText(q)}`;

      const expText = getExplanationText(q);
      const expEl = $('q-feedback-explanation');
      if (expText) {
        expEl.textContent = `解析：${expText}`;
        expEl.classList.remove('hidden');
      } else {
        expEl.classList.add('hidden');
      }
    } else {
      fbEl.classList.add('hidden');
    }

    // 底部按钮状态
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
    const sess = state.session;
    if (!sess) return;
    const q = sess.questions[sess.index];
    if (!q) return;

    clearAutoNextTimer();

    // 模拟考试模式：允许自由选择/更改答案，交卷时统一判题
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

    // 考后复盘或已判题时不再改动
    const existing = getAnswerRecord(q);
    if (existing && existing.submitted) return;

    // 多选题（预留）：点击仅切换勾选状态，需点击「提交答案」判题
    if (q.type === 'multiple') {
      const cur = normalizeSelected(sess.draftMulti[q.id]);
      sess.draftMulti[q.id] = cur.includes(key)
        ? cur.filter((k) => k !== key)
        : cur.concat(key).sort();
      renderQuizView();
      return;
    }

    // 单选题与判断题：点击立即判题
    gradeQuestion(q, key);
  }

  function submitMultipleAnswer() {
    const sess = state.session;
    if (!sess || sess.mode === 'exam') return;
    const q = sess.questions[sess.index];
    if (!q || q.type !== 'multiple') return;
    const chosen = normalizeSelected(sess.draftMulti[q.id]);
    if (chosen.length === 0) return;
    gradeQuestion(q, chosen);
  }

  function gradeQuestion(q, selected) {
    const sess = state.session;
    if (!sess) return;

    const ok = isAnswerCorrect(q, selected);
    const record = {
      selected,
      isCorrect: ok,
      updatedAt: Date.now(),
      submitted: true
    };

    if (sess.usePersistedProgress) {
      state.store.progress[q.id] = {
        selected,
        isCorrect: ok,
        updatedAt: record.updatedAt
      };
    } else {
      sess.answers[q.id] = record;
      // 同步记录至总进度，确保首页总正确率反映刷题情况
      state.store.progress[q.id] = {
        selected,
        isCorrect: ok,
        updatedAt: record.updatedAt
      };
    }

    if (!ok) {
      addWrongId(q.id);
    } else if (sess.mode === 'wrong' && state.store.settings.removeWrongOnCorrect) {
      if (removeWrongId(q.id)) {
        showToast('答对了，已自动移出错题本');
      }
    }

    saveStore();
    renderQuizView();

    if (ok && state.store.settings.autoNext && sess.index < sess.questions.length - 1) {
      clearAutoNextTimer();
      state.autoNextTimerId = setTimeout(() => {
        if (state.currentView === 'quiz' && state.session === sess && sess.index < sess.questions.length - 1) {
          sess.index += 1;
          renderQuizView();
        }
      }, 480);
    }
  }

  function navigateQuestion(delta) {
    const sess = state.session;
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
    const sess = state.session;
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
    if (!state.manifest) return;
    state.manifest.categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat.categoryId;
      opt.textContent = cat.shortName || cat.category;
      select.appendChild(opt);
    });
  }

  function openSearchView() {
    state.searchRevealed.clear();
    renderSearchResults();
    showView('search');
  }

  function renderSearchResults() {
    const keyword = $('search-input').value.trim();
    const catFilter = $('search-cat-filter').value;
    const typeFilter = $('search-type-filter').value;
    const showAllAnswers = $('chk-show-all-answers').checked;

    $('btn-clear-search').classList.toggle('hidden', keyword.length === 0);

    const kwLower = keyword.toLowerCase();
    const filtered = state.allQuestions.filter((q) => {
      if (catFilter !== 'all' && q.categoryId !== catFilter) return false;
      if (typeFilter !== 'all' && q.type !== typeFilter) return false;
      if (kwLower) {
        const stemHit = String(q.question || '').toLowerCase().includes(kwLower);
        if (stemHit) return true;
        const optsHit = Object.values(q.options || {}).some((val) =>
          String(val).toLowerCase().includes(kwLower)
        );
        return optsHit;
      }
      return true;
    });

    state.lastFilteredQuestions = filtered;
    $('search-count-sub').textContent = `匹配 ${filtered.length} / ${state.allQuestions.length} 题`;
    $('btn-practice-filtered').disabled = filtered.length === 0;

    const container = $('search-results');
    container.innerHTML = '';

    if (filtered.length === 0) {
      container.innerHTML = '<div class="search-empty">未找到匹配的题目，请尝试更换关键词或筛选条件。</div>';
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((q, idx) => {
      const revealed = showAllAnswers || state.searchRevealed.has(q.id);
      const correctKeys = getCorrectKeys(q);
      const isFav = state.store.favoriteIds.includes(q.id);
      const expText = getExplanationText(q);

      const item = document.createElement('article');
      item.className = 'search-item';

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

      const answerBlockHtml = revealed
        ? `<div class="search-answer-bar">
             正确答案：${escapeHtml(getCorrectAnswerText(q))}
             ${expText ? `<div class="search-exp">解析：${escapeHtml(expText)}</div>` : ''}
           </div>`
        : `<button type="button" class="btn btn-secondary search-reveal-btn" data-reveal-id="${escapeHtml(q.id)}">查看答案</button>`;

      item.innerHTML = `
        <div class="search-item-head">
          <div class="search-item-badges">
            <span class="search-q-num">#${idx + 1}</span>
            <span class="badge badge-type">${escapeHtml(getQuestionTypeLabel(q))}</span>
            <span class="badge badge-cat">${escapeHtml(getCategoryShortName(q))}</span>
          </div>
          <button type="button" class="icon-btn ${isFav ? 'is-active-fav' : ''}" data-search-fav="${escapeHtml(q.id)}" aria-label="${isFav ? '取消收藏' : '收藏题目'}">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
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
        const added = toggleFavorite(q.id);
        favBtn.classList.toggle('is-active-fav', added);
        showToast(added ? '已加入收藏夹' : '已取消收藏');
      });

      const revealBtn = item.querySelector('[data-reveal-id]');
      if (revealBtn) {
        revealBtn.addEventListener('click', () => {
          state.searchRevealed.add(q.id);
          renderSearchResults();
        });
      }

      fragment.appendChild(item);
    });

    container.appendChild(fragment);
  }

  // =========================================================================
  // 退出与数据清理
  // =========================================================================
  function goHomeFromQuiz() {
    if (state.session && state.session.mode === 'exam') {
      showConfirm(
        '退出模拟考试',
        '当前考试尚未交卷，返回首页将放弃本次考试进度，确认退出吗？',
        '退出考试',
        () => {
          clearExamTimer();
          state.session = null;
          renderHome();
          showView('home');
        },
        true
      );
      return;
    }

    if (state.session && state.session.mode === 'exam-review' && state.examResult) {
      state.session = null;
      renderExamResult();
      showView('result');
      return;
    }

    state.session = null;
    renderHome();
    showView('home');
  }

  function handleResetCurrentProgress() {
    const sess = state.session;
    if (!sess) return;

    if (sess.mode === 'wrong') {
      showConfirm(
        '清空错题本',
        `确定要清空错题本中的全部 ${state.store.wrongIds.length} 道错题吗？此操作不可撤销。`,
        '清空错题本',
        () => {
          state.store.wrongIds = [];
          saveStore();
          state.session = null;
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
          sess.questions.forEach((q) => {
            delete state.store.progress[q.id];
          });
          if (sess.scopeKey) {
            state.store.lastIndex[sess.scopeKey] = 0;
          }
          saveStore();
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
    // 重试加载
    $('btn-retry-load').addEventListener('click', initData);

    // 主题快捷切换按钮
    ['btn-theme-home', 'btn-theme-quiz', 'btn-theme-result', 'btn-theme-search'].forEach((id) => {
      $(id).addEventListener('click', toggleThemeQuick);
    });

    // 跟随系统深色模式变化
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) {
        mq.addEventListener('change', applyTheme);
      }
    }

    // 首页入口按钮
    $('btn-mode-sequential').addEventListener('click', startSequentialAll);
    $('btn-mode-random').addEventListener('click', startRandomAll);
    $('btn-mode-exam').addEventListener('click', () => openModal('modal-exam-config'));
    $('btn-mode-wrong').addEventListener('click', startWrongBook);
    $('btn-mode-favorite').addEventListener('click', startFavorites);
    $('btn-mode-search').addEventListener('click', openSearchView);

    // 答题页按钮
    $('btn-quiz-back').addEventListener('click', goHomeFromQuiz);
    $('btn-prev-q').addEventListener('click', () => navigateQuestion(-1));
    $('btn-next-q').addEventListener('click', () => {
      if (state.session && state.session.mode === 'exam' && state.session.index === state.session.questions.length - 1) {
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
      if (!state.session) return;
      const q = state.session.questions[state.session.index];
      if (!q) return;
      const added = toggleFavorite(q.id);
      renderQuizView();
      showToast(added ? '已加入收藏夹' : '已取消收藏');
    });

    $('chk-auto-next').addEventListener('change', (e) => {
      state.store.settings.autoNext = e.target.checked;
      $('setting-auto-next').checked = e.target.checked;
      saveStore();
      if (!e.target.checked) clearAutoNextTimer();
    });

    $('btn-remove-wrong').addEventListener('click', () => {
      if (!state.session || state.session.mode !== 'wrong') return;
      const q = state.session.questions[state.session.index];
      if (!q) return;
      removeWrongId(q.id);
      saveStore();
      state.session.questions.splice(state.session.index, 1);
      showToast('已移出错题本');
      if (state.session.questions.length === 0) {
        state.session = null;
        renderHome();
        showView('home');
      } else {
        if (state.session.index >= state.session.questions.length) {
          state.session.index = state.session.questions.length - 1;
        }
        renderQuizView();
      }
    });

    $('btn-reset-current').addEventListener('click', handleResetCurrentProgress);

    // 模拟考试配置弹窗
    $('exam-count-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      const val = chip.dataset.count;
      const num = val === 'all' ? state.allQuestions.length : parseInt(val, 10);
      $('exam-custom-count').value = String(Math.min(num, state.allQuestions.length));
      document.querySelectorAll('#exam-count-chips .chip').forEach((c) => {
        c.classList.toggle('active', c === chip);
      });
    });

    $('exam-custom-count').addEventListener('input', () => {
      const val = parseInt($('exam-custom-count').value, 10);
      document.querySelectorAll('#exam-count-chips .chip').forEach((c) => {
        const chipNum = c.dataset.count === 'all' ? state.allQuestions.length : parseInt(c.dataset.count, 10);
        c.classList.toggle('active', chipNum === val);
      });
    });

    $('btn-start-exam').addEventListener('click', startMockExam);

    // 考试结果页按钮
    $('btn-result-home').addEventListener('click', () => {
      renderHome();
      showView('home');
    });
    $('btn-review-wrong').addEventListener('click', () => startExamReview(true, 0));
    $('btn-review-all').addEventListener('click', () => startExamReview(false, 0));
    $('btn-exam-again').addEventListener('click', () => openModal('modal-exam-config'));

    // 搜题 / 背题页事件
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
      if (state.lastFilteredQuestions.length === 0) return;
      startSession({
        mode: 'filtered',
        title: `筛选练习（${state.lastFilteredQuestions.length} 题）`,
        usePersistedProgress: false,
        questions: state.lastFilteredQuestions.slice()
      });
    });

    // 设置弹窗
    $('btn-open-settings').addEventListener('click', () => {
      $('setting-auto-next').checked = state.store.settings.autoNext;
      $('setting-remove-wrong').checked = state.store.settings.removeWrongOnCorrect;
      applyTheme();
      openModal('modal-settings');
    });

    $('theme-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      state.store.settings.theme = chip.dataset.themeVal;
      saveStore();
      applyTheme();
    });

    $('setting-auto-next').addEventListener('change', (e) => {
      state.store.settings.autoNext = e.target.checked;
      $('chk-auto-next').checked = e.target.checked;
      saveStore();
    });

    $('setting-remove-wrong').addEventListener('change', (e) => {
      state.store.settings.removeWrongOnCorrect = e.target.checked;
      saveStore();
    });

    $('btn-clear-progress').addEventListener('click', () => {
      showConfirm(
        '清空全部答题进度',
        '确定要清空所有分类的答题进度和正确率记录吗？（错题本和收藏夹将保留）',
        '确认清空',
        () => {
          state.store.progress = {};
          state.store.lastIndex = {};
          saveStore();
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
        `确定要清空错题本中的全部 ${state.store.wrongIds.length} 道题目吗？`,
        '确认清空',
        () => {
          state.store.wrongIds = [];
          saveStore();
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
        `确定要清空收藏夹中的全部 ${state.store.favoriteIds.length} 道题目吗？`,
        '确认清空',
        () => {
          state.store.favoriteIds = [];
          saveStore();
          closeModal('modal-settings');
          renderHome();
          showToast('已清空收藏夹');
        },
        true
      );
    });

    // 确认弹窗按钮
    $('btn-confirm-cancel').addEventListener('click', () => {
      closeModal('modal-confirm');
      state.confirmCallback = null;
    });
    $('btn-confirm-ok').addEventListener('click', () => {
      const cb = state.confirmCallback;
      closeModal('modal-confirm');
      state.confirmCallback = null;
      if (typeof cb === 'function') cb();
    });

    // 通用弹窗关闭（按钮与遮罩点击）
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

    // 桌面端键盘快捷键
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

    if (state.currentView !== 'quiz' || !state.session) return;

    if (isAnyModalOpen()) {
      if (e.key.toLowerCase() === 'g' && !$('modal-sheet').classList.contains('hidden')) {
        e.preventDefault();
        closeModal('modal-sheet');
      }
      return;
    }

    const sess = state.session;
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
      const added = toggleFavorite(q.id);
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

    // 选项快捷键：A-D 或 1-4（判断题同时支持 T/F、A/B、1/2）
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
    applyTheme();
    bindEvents();
    initData();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
