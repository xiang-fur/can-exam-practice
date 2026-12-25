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
  getOptionKeys,
  getCorrectKeys,
  normalizeSelected,
  isAnswerCorrect,
  getCorrectAnswerText,
  getExplanationText,
  getQuestionImage,
  getOptionImage,
  hasOptionImages,
  shuffleArray
} from './js/question-bank.js';
import { ExamStorage } from './js/storage.js';
import { ThemeManager } from './js/theme.js';
import { WebAppManager } from './js/webapp.js';
import { I18nManager } from './js/i18n.js';

const REQUIRED_CATEGORY_IDS = new Set(['cat1', 'cat2', 'cat3', 'cat4', 'cat5']);
const AUTO_NEXT_DELAY_MS = 1200;
const MODAL_CLOSE_MS = 250;
const SEARCH_PAGE_SIZE = 30;

const ICONS = {
  sun: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>',
  moon: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>',
  zoom: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>'
};

const bank = createQuestionBank({ basePath: './data' });
const storage = new ExamStorage();

const uiState = {
  currentView: 'loading',
  session: null,
  examResult: null,
  examTimerId: null,
  autoNextTimerId: null,
  autoNextPending: false,
  toastTimerId: null,
  confirmCallback: null,
  lightboxSelectCallback: null,
  draftOptionalScope: null,
  searchRevealed: new Set(),
  lastFilteredQuestions: [],
  searchRenderedCount: 0,
  searchRenderParams: { keyword: '', showAllAnswers: true },
  searchObserver: null,
  searchDebounceTimerId: null,
  searchComposing: false,
  modalCloseTimers: new Map(),
  pendingQuestionTransition: null,
  pendingGradeFeedback: null,
  themeInitialized: false,
  i18nReady: false
};

const $ = (id) => document.getElementById(id);

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function replayAnimation(el, className, groupClasses = [className]) {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove(...groupClasses);
  void el.offsetWidth;
  el.classList.add(className);
  const cleanup = () => {
    el.classList.remove(className);
  };
  el.addEventListener('animationend', cleanup, { once: true });
}

const views = {
  loading: $('loading-view'),
  error: $('error-view'),
  home: $('home-view'),
  quiz: $('quiz-view'),
  result: $('exam-result-view'),
  search: $('search-view')
};

const i18n = new I18nManager({
  getPreference: () => storage.getSetting('locale'),
  setPreference: (val) => storage.setSetting('locale', val),
  onChange: ({ preference, effective }) => {
    document.querySelectorAll('#locale-chips .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.localeVal === preference);
    });
    const hintEl = $('locale-system-hint');
    if (hintEl) {
      const curLang = i18n.t(`locale.name.${effective}`);
      const sysLang = i18n.t(`locale.name.${i18n.getBrowserLocale()}`);
      hintEl.textContent =
        preference === 'auto'
          ? i18n.t('locale.hintAuto', { lang: curLang })
          : i18n.t('locale.hintManual', { lang: curLang, sysLang });
    }
    if (!uiState.i18nReady) return;
    themeManager.apply();
    webAppManager.emit();
    if (bank.getManifest()) {
      populateSearchCategoryFilter();
      if (uiState.currentView === 'home') renderHome();
      else if (uiState.currentView === 'quiz') renderQuizView();
      else if (uiState.currentView === 'result') renderExamResult();
      else if (uiState.currentView === 'search') renderSearchResults();
      if ($('modal-scope') && $('modal-scope').classList.contains('is-open')) {
        renderScopeModalContent();
      }
      if ($('modal-sheet') && $('modal-sheet').classList.contains('is-open')) {
        openAnswerSheet();
      }
    }
  }
});

const t = (key, params) => i18n.t(key, params);

function getCategoryDisplayName(catOrQuestion) {
  if (!catOrQuestion) return t('cat.uncategorized');
  if (typeof catOrQuestion === 'string') {
    return i18n.getCategoryName(catOrQuestion, bank.getCategoryShortName(catOrQuestion));
  }
  const catId = catOrQuestion.categoryId;
  const fallback = catOrQuestion.shortName || catOrQuestion.category || bank.getCategoryShortName(catOrQuestion);
  return i18n.getCategoryName(catId || catOrQuestion, fallback);
}

function getSessionTitle(sess) {
  if (!sess) return '';
  if (typeof sess.getTitle === 'function') return sess.getTitle();
  return sess.title || '';
}

const themeManager = new ThemeManager({
  getPreference: () => storage.getSetting('theme'),
  setPreference: (val) => storage.setSetting('theme', val),
  onChange: ({ preference, effective }) => {
    const iconHtml = effective === 'dark' ? ICONS.sun : ICONS.moon;
    document.querySelectorAll('.theme-icon').forEach((el) => {
      el.innerHTML = iconHtml;
      if (uiState.themeInitialized) {
        replayAnimation(el, 'anim-theme-spin');
      }
    });
    uiState.themeInitialized = true;
    document.querySelectorAll('#theme-chips .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeVal === preference);
    });
    const hintEl = $('theme-system-hint');
    if (hintEl) {
      const sysLabel =
        themeManager.getSystemTheme() === 'dark' ? t('settings.themeDark') : t('settings.themeLight');
      const curLabel = preference === 'dark' ? t('settings.themeDark') : t('settings.themeLight');
      hintEl.textContent =
        preference === 'system'
          ? t('settings.themeHintSystem', { sys: sysLabel })
          : t('settings.themeHintManual', { cur: curLabel, sys: sysLabel });
    }
  }
});

const webAppManager = new WebAppManager({
  isDismissed: () => Boolean(storage.getSetting('webappGuideDismissed')),
  setDismissed: (val) => storage.setSetting('webappGuideDismissed', Boolean(val)),
  t,
  onChange: ({ visible, info }) => {
    const card = $('webapp-guide');
    if (!card) return;
    if (!visible) {
      if (!card.classList.contains('hidden') && !prefersReducedMotion()) {
        card.classList.add('is-dismissing');
        setTimeout(() => {
          card.classList.add('hidden');
          card.classList.remove('is-dismissing');
        }, 260);
      } else {
        card.classList.add('hidden');
        card.classList.remove('is-dismissing');
      }
      return;
    }

    card.classList.remove('hidden', 'is-dismissing');
    $('webapp-guide-title').textContent = info.title;
    $('webapp-guide-desc').textContent = info.desc;

    const actionsRow = $('webapp-guide-actions');
    const installBtn = $('btn-install-webapp');
    if (actionsRow) {
      actionsRow.classList.toggle('hidden', !info.canOneTapInstall);
    }
    if (installBtn && info.canOneTapInstall && info.actionLabel) {
      installBtn.textContent = info.actionLabel;
    }
  },
  onInstalled: () => {
    showToast(t('toast.webappInstalled'));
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
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  if (uiState.toastTimerId) clearTimeout(uiState.toastTimerId);
  uiState.toastTimerId = setTimeout(() => {
    el.classList.remove('is-visible');
    uiState.toastTimerId = null;
  }, 2200);
}

function hideAutoNextIndicator() {
  const hintEl = $('q-auto-next-hint');
  const barEl = $('q-auto-next-bar');
  const fillEl = $('q-auto-next-bar-fill');
  if (hintEl) hintEl.classList.add('hidden');
  if (barEl) barEl.classList.add('hidden');
  if (fillEl) fillEl.classList.remove('is-draining');
}

function clearAutoNextTimer() {
  if (uiState.autoNextTimerId) {
    clearTimeout(uiState.autoNextTimerId);
    uiState.autoNextTimerId = null;
  }
  uiState.autoNextPending = false;
  hideAutoNextIndicator();
}

function clearExamTimer() {
  if (uiState.examTimerId) {
    clearInterval(uiState.examTimerId);
    uiState.examTimerId = null;
  }
}

function disconnectSearchObserver() {
  if (uiState.searchObserver) {
    uiState.searchObserver.disconnect();
    uiState.searchObserver = null;
  }
}

function showView(name) {
  clearAutoNextTimer();
  const prevView = uiState.currentView;
  if (prevView === 'search' && name !== 'search') {
    disconnectSearchObserver();
    const container = $('search-results');
    if (container) container.innerHTML = '';
    uiState.searchRenderedCount = 0;
  }
  Object.keys(views).forEach((key) => {
    const viewEl = views[key];
    const isTarget = key === name;
    viewEl.classList.toggle('hidden', !isTarget);
    if (!isTarget) {
      viewEl.classList.remove('is-entering');
    }
  });
  uiState.currentView = name;
  window.scrollTo({ top: 0, behavior: 'auto' });

  if (name !== 'loading' && prevView !== name) {
    replayAnimation(views[name], 'is-entering');
  }
}

function openModal(id) {
  const el = $(id);
  if (!el) return;
  const pendingTimer = uiState.modalCloseTimers.get(id);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    uiState.modalCloseTimers.delete(id);
  }
  el.classList.remove('hidden');
  void el.offsetWidth;
  el.classList.add('is-open');
}

function closeModal(id, onAfterClose = null) {
  const el = $(id);
  if (!el) {
    if (typeof onAfterClose === 'function') onAfterClose();
    return;
  }
  const pendingTimer = uiState.modalCloseTimers.get(id);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    uiState.modalCloseTimers.delete(id);
  }
  el.classList.remove('is-open');

  if (el.classList.contains('hidden')) {
    if (typeof onAfterClose === 'function') onAfterClose();
    return;
  }

  const delay = prefersReducedMotion() ? 0 : MODAL_CLOSE_MS;
  const timer = setTimeout(() => {
    el.classList.add('hidden');
    uiState.modalCloseTimers.delete(id);
    if (typeof onAfterClose === 'function') onAfterClose();
  }, delay);
  uiState.modalCloseTimers.set(id, timer);
}

function isAnyModalOpen() {
  return Boolean(document.querySelector('.modal-backdrop.is-open'));
}

function closeAllModals() {
  document.querySelectorAll('.modal-backdrop.is-open').forEach((el) => {
    if (el.id === 'modal-lightbox') {
      closeLightbox();
    } else {
      closeModal(el.id);
    }
  });
  uiState.confirmCallback = null;
}

function resetLightboxState() {
  uiState.lightboxSelectCallback = null;
  const img = $('lightbox-img');
  if (img) img.classList.remove('is-zoomed');
  const zoomBtn = $('btn-lightbox-zoom');
  if (zoomBtn) zoomBtn.textContent = t('lightbox.zoomIn');
  const selectBtn = $('btn-lightbox-select');
  if (selectBtn) selectBtn.classList.add('hidden');
}

function openLightbox(src, caption = '', selectAction = null) {
  if (!src) return;
  resetLightboxState();
  const titleText = caption || t('lightbox.defaultCaption');
  const img = $('lightbox-img');
  img.src = src;
  img.alt = titleText;
  $('lightbox-caption').textContent = titleText;

  const selectBtn = $('btn-lightbox-select');
  if (selectAction && typeof selectAction.onSelect === 'function') {
    uiState.lightboxSelectCallback = selectAction.onSelect;
    selectBtn.textContent = selectAction.label || t('lightbox.selectItem');
    selectBtn.classList.remove('hidden');
  } else {
    selectBtn.classList.add('hidden');
  }

  openModal('modal-lightbox');
}

function closeLightbox() {
  uiState.lightboxSelectCallback = null;
  closeModal('modal-lightbox', resetLightboxState);
}

function toggleLightboxZoom() {
  const img = $('lightbox-img');
  if (!img) return;
  const zoomed = img.classList.toggle('is-zoomed');
  const zoomBtn = $('btn-lightbox-zoom');
  if (zoomBtn) zoomBtn.textContent = zoomed ? t('lightbox.zoomOut') : t('lightbox.zoomIn');
}

function showConfirm(title, desc, okText, onConfirm, isDanger = true) {
  $('confirm-title').textContent = title;
  $('confirm-desc').textContent = desc;
  const okBtn = $('btn-confirm-ok');
  okBtn.textContent = okText || t('confirm.ok');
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

    // 首次打开时默认弹出题库范围选择弹窗，保存后不再主动弹出
    if (!storage.getSetting('scopeConfigured')) {
      openScopeModal();
    }
  } catch (err) {
    console.error('加载题库失败:', err);
    const isFileProto = window.location.protocol === 'file:';
    $('error-message').textContent = isFileProto
      ? t('error.fileProtocol')
      : t('error.generic', { message: err.message || t('error.networkFallback') });
    showView('error');
  }
}

// =========================================================================
// 题库范围选择（1～5 必选，6～7 可选，独立弹窗保存并持久化）
// =========================================================================
function isCategoryRequired(categoryId) {
  return REQUIRED_CATEGORY_IDS.has(categoryId);
}

function isCategoryIncluded(categoryId, optMapOverride = null) {
  if (isCategoryRequired(categoryId)) return true;
  const optMap = optMapOverride || storage.getSetting('optionalCategories') || {};
  return optMap[categoryId] !== false;
}

function getScopedQuestions(optMapOverride = null) {
  return bank.getAllQuestions().filter((q) => isCategoryIncluded(q.categoryId, optMapOverride));
}

function computeBreakdown(questions) {
  const counts = { single: 0, judge: 0, multiple: 0, total: questions.length };
  questions.forEach((q) => {
    if (q.type === 'single') counts.single += 1;
    else if (q.type === 'judge') counts.judge += 1;
    else if (q.type === 'multiple') counts.multiple += 1;
  });
  return counts;
}

function updateScopeSummaryPill(draft) {
  const categories = bank.getCategories();
  const scopedTotal = getScopedQuestions(draft).length;
  const selectedCatCount = categories.filter((cat) => isCategoryIncluded(cat.categoryId, draft)).length;
  const pillEl = $('scope-summary-pill');
  if (pillEl) {
    pillEl.textContent = t('scope.summary', {
      selected: selectedCatCount,
      total: categories.length,
      questions: scopedTotal
    });
  }
}

function renderScopeModalContent() {
  const reqEl = $('scope-required-list');
  const optEl = $('scope-optional-list');
  if (!reqEl || !optEl) return;

  const categories = bank.getCategories();
  const draft = uiState.draftOptionalScope || { ...(storage.getSetting('optionalCategories') || {}) };
  uiState.draftOptionalScope = draft;

  reqEl.innerHTML = '';
  optEl.innerHTML = '';

  categories.forEach((cat, idx) => {
    const isReq = isCategoryRequired(cat.categoryId);
    const included = isCategoryIncluded(cat.categoryId, draft);
    const tCount = (cat.counts && cat.counts.total) || bank.getQuestionsByCategory(cat.categoryId).length;
    const shortName = getCategoryDisplayName(cat);

    if (isReq) {
      const pill = document.createElement('div');
      pill.className = 'scope-req-pill';
      pill.setAttribute('aria-label', `${shortName} (${t('cat.tagRequired')})`);
      pill.innerHTML = `
        <span class="scope-req-check" aria-hidden="true">✓</span>
        <span class="scope-req-name">${idx + 1}. ${escapeHtml(shortName)}</span>
        <span class="scope-tag scope-tag-req">${escapeHtml(t('cat.tagRequired'))}</span>
      `;
      reqEl.appendChild(pill);
    } else {
      const row = document.createElement('label');
      row.className = `scope-opt-row ${included ? 'is-checked' : ''}`;
      row.innerHTML = `
        <div class="scope-opt-main">
          <div class="scope-opt-title-row">
            <span class="scope-opt-name">${idx + 1}. ${escapeHtml(shortName)}</span>
            <span class="scope-tag scope-tag-opt">${escapeHtml(t('cat.tagOptional'))}</span>
            ${cat.hasImages ? `<span class="scope-tag scope-tag-img">${escapeHtml(t('cat.tagImages'))}</span>` : ''}
          </div>
          <div class="scope-opt-meta">${escapeHtml(t(included ? 'scope.optMetaIncluded' : 'scope.optMetaExcluded', { count: tCount }))}</div>
        </div>
        <span class="switch-inline scope-switch">
          <input type="checkbox" ${included ? 'checked' : ''} data-scope-cat="${escapeHtml(cat.categoryId)}">
          <span class="switch-track"></span>
        </span>
      `;
      const checkbox = row.querySelector('input[type="checkbox"]');
      const metaEl = row.querySelector('.scope-opt-meta');
      checkbox.addEventListener('change', (e) => {
        const checked = e.target.checked;
        draft[cat.categoryId] = checked;
        uiState.draftOptionalScope = draft;
        row.classList.toggle('is-checked', checked);
        if (metaEl) {
          metaEl.textContent = t(checked ? 'scope.optMetaIncluded' : 'scope.optMetaExcluded', { count: tCount });
        }
        updateScopeSummaryPill(draft);
      });
      optEl.appendChild(row);
    }
  });

  updateScopeSummaryPill(draft);
}

function openScopeModal() {
  uiState.draftOptionalScope = { ...(storage.getSetting('optionalCategories') || {}) };
  renderScopeModalContent();
  openModal('modal-scope');
}

function saveScopeModal() {
  const nextScope = uiState.draftOptionalScope || { ...(storage.getSetting('optionalCategories') || {}) };
  storage.setSetting('optionalCategories', nextScope);
  storage.setSetting('scopeConfigured', true);
  uiState.draftOptionalScope = null;
  populateSearchCategoryFilter();
  updateExamCustomMax();
  renderHome();
  closeModal('modal-scope');
  const total = getScopedQuestions().length;
  showToast(t('toast.scopeSaved', { total }));
}

// =========================================================================
// 首页渲染
// =========================================================================
function renderHome() {
  const manifest = bank.getManifest();
  if (!manifest) return;

  const categories = bank.getCategories();
  const scopedQuestions = getScopedQuestions();
  const stats = storage.computeStats(scopedQuestions.map((q) => q.id));
  const pct = stats.total > 0 ? Math.round((stats.answered / stats.total) * 100) : 0;

  $('app-title').textContent = t('app.title');
  $('app-subtitle').textContent = t('app.subtitle');

  $('stat-answered').textContent = String(stats.answered);
  $('stat-total').textContent = String(stats.total);
  $('stat-accuracy').textContent = stats.accuracy === null ? '--' : `${stats.accuracy}%`;
  $('stat-progress-fill').style.width = `${pct}%`;
  $('stat-progress-track').setAttribute('aria-valuenow', String(pct));

  const breakdown = computeBreakdown(scopedQuestions);
  const parts = [
    t('summary.single', { count: breakdown.single }),
    t('summary.judge', { count: breakdown.judge })
  ];
  if (breakdown.multiple > 0) parts.push(t('summary.multiple', { count: breakdown.multiple }));
  $('stat-bank-breakdown').textContent = parts.join(' · ');
  $('stat-correct-detail').textContent = t('summary.correctDetail', {
    correct: stats.correct,
    wrong: stats.wrong
  });

  const lastAllIdx = storage.getLastIndex('all') || 0;
  $('meta-sequential').textContent =
    stats.answered > 0 && stats.total > 0
      ? t('home.mode.sequentialResume', { index: Math.min(lastAllIdx + 1, stats.total) })
      : t('home.mode.sequentialTotal', { total: stats.total });

  $('badge-wrong-count').textContent = String(storage.getWrongIds().length);
  $('badge-fav-count').textContent = String(storage.getFavoriteIds().length);

  const includedCount = categories.filter((c) => isCategoryIncluded(c.categoryId)).length;
  $('category-count-hint').textContent = t('home.categoriesHint', {
    included: includedCount,
    total: categories.length
  });

  const listEl = $('category-list');
  listEl.innerHTML = '';

  categories.forEach((cat, idx) => {
    const catQuestions = bank.getQuestionsByCategory(cat.categoryId);
    const catStats = storage.computeStats(catQuestions.map((q) => q.id));
    const catPct = catStats.total > 0 ? Math.round((catStats.answered / catStats.total) * 100) : 0;
    const accText =
      catStats.accuracy === null ? t('cat.unstarted') : t('cat.accuracy', { acc: catStats.accuracy });
    const sCount = (cat.counts && cat.counts.single) || 0;
    const jCount = (cat.counts && cat.counts.judge) || 0;
    const tCount = (cat.counts && cat.counts.total) || catStats.total;
    const isReq = isCategoryRequired(cat.categoryId);
    const included = isCategoryIncluded(cat.categoryId);
    const displayName = getCategoryDisplayName(cat);
    const countsText = t('cat.counts', { single: sCount, judge: jCount, total: tCount });

    const card = document.createElement('div');
    card.className = `glass-card cat-card${included ? '' : ' is-excluded'}`;

    if (!included) {
      // 未纳入当前范围：不显示进度与刷题按钮，且不可点击进入
      card.setAttribute('aria-disabled', 'true');
      card.innerHTML = `
        <div class="cat-card-top cat-card-top-excluded">
          <div class="cat-title-col">
            <div class="cat-name-row">
              <span class="cat-name">${idx + 1}. ${escapeHtml(displayName)}</span>
              <span class="scope-tag scope-tag-opt">${escapeHtml(t('cat.tagOptional'))}</span>
              ${cat.hasImages ? `<span class="scope-tag scope-tag-img">${escapeHtml(t('cat.tagImages'))}</span>` : ''}
              <span class="scope-tag scope-tag-excluded">${escapeHtml(t('cat.tagExcluded'))}</span>
            </div>
            <div class="cat-counts">${escapeHtml(countsText)}</div>
          </div>
        </div>
      `;
      listEl.appendChild(card);
      return;
    }

    card.innerHTML = `
      <div class="cat-card-top">
        <div class="cat-title-col">
          <div class="cat-name-row">
            <span class="cat-name">${idx + 1}. ${escapeHtml(displayName)}</span>
            <span class="scope-tag ${isReq ? 'scope-tag-req' : 'scope-tag-opt'}">${escapeHtml(isReq ? t('cat.tagRequired') : t('cat.tagOptional'))}</span>
            ${cat.hasImages ? `<span class="scope-tag scope-tag-img">${escapeHtml(t('cat.tagImages'))}</span>` : ''}
          </div>
          <div class="cat-counts">${escapeHtml(countsText)}</div>
        </div>
        <div class="cat-acc">${escapeHtml(accText)}</div>
      </div>
      <div class="cat-progress-row">
        <div class="progress-track">
          <div class="progress-fill" style="width: ${catPct}%"></div>
        </div>
        <span class="cat-progress-text">${catStats.answered} / ${tCount}</span>
      </div>
      <div class="cat-actions">
        <button type="button" class="btn btn-primary cat-btn-primary" data-cat-seq="${escapeHtml(cat.categoryId)}">
          ${escapeHtml(catStats.answered > 0 && catStats.answered < tCount ? t('cat.continue') : t('cat.sequential'))}
        </button>
        <button type="button" class="btn btn-glass" data-cat-rand="${escapeHtml(cat.categoryId)}">${escapeHtml(t('cat.random'))}</button>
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
    showToast(t('toast.noQuestions'));
    return;
  }

  uiState.session = {
    mode: config.mode,
    title: config.title || '',
    getTitle: config.getTitle || null,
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
  const qs = getScopedQuestions();
  startSession({
    mode: 'sequential',
    getTitle: () => t('home.mode.sequential'),
    scopeKey: 'all',
    usePersistedProgress: true,
    questions: qs,
    startIndex: findResumeIndex(qs, 'all')
  });
}

function startRandomAll() {
  startSession({
    mode: 'random',
    getTitle: () => t('home.mode.random'),
    usePersistedProgress: false,
    questions: shuffleArray(getScopedQuestions())
  });
}

async function startCategoryPractice(catMeta, isRandom) {
  if (!isCategoryIncluded(catMeta.categoryId)) {
    return;
  }
  const qs = await bank.loadCategory(catMeta.categoryId);
  if (!qs || qs.length === 0) {
    showToast(t('toast.catEmpty'));
    return;
  }
  if (isRandom) {
    startSession({
      mode: 'random',
      getTitle: () => t('cat.randomSuffix', { name: getCategoryDisplayName(catMeta) }),
      usePersistedProgress: false,
      questions: shuffleArray(qs)
    });
  } else {
    startSession({
      mode: 'category',
      getTitle: () => getCategoryDisplayName(catMeta),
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
    showToast(t('toast.wrongEmpty'));
    return;
  }
  startSession({
    mode: 'wrong',
    getTitle: () => t('session.wrongTitle'),
    usePersistedProgress: false,
    questions: qs
  });
}

function startFavorites() {
  const qs = bank.getQuestionsByIds(storage.getFavoriteIds());
  if (qs.length === 0) {
    showToast(t('toast.favEmpty'));
    return;
  }
  startSession({
    mode: 'favorite',
    getTitle: () => t('session.favTitle'),
    usePersistedProgress: false,
    questions: qs
  });
}

// =========================================================================
// 模拟考试
// =========================================================================
function updateExamCustomMax() {
  const total = getScopedQuestions().length || bank.getAllQuestions().length || 244;
  const input = $('exam-custom-count');
  input.max = String(total);
  if (Number(input.value) > total) input.value = String(total);
}

function startMockExam() {
  const pool = getScopedQuestions();
  const totalAvailable = pool.length;
  if (totalAvailable === 0) {
    showToast(t('toast.scopeEmpty'));
    return;
  }
  let count = parseInt($('exam-custom-count').value, 10);
  if (Number.isNaN(count) || count < 1) count = Math.min(100, totalAvailable);
  count = Math.min(count, totalAvailable);

  const durationMin = parseInt($('exam-duration-select').value, 10) || 60;
  const passScore = parseInt($('exam-pass-select').value, 10) || 90;
  const examQuestions = bank.sample(count, pool);

  closeModal('modal-exam-config');

  startSession({
    mode: 'exam',
    getTitle: () => t('home.mode.exam'),
    usePersistedProgress: false,
    questions: examQuestions,
    exam: {
      totalSeconds: durationMin * 60,
      remainingSeconds: durationMin * 60,
      passScore,
      seededProgressIds: new Set()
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
      showToast(t('toast.examTimeUp'));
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
      ? t('confirm.submitExamUnanswered', { unanswered })
      : t('confirm.submitExamAllDone', { total });
  showConfirm(
    t('confirm.submitExamTitle'),
    desc,
    t('confirm.submitExamOk'),
    () => {
      closeModal('modal-sheet');
      finalizeExam();
    },
    false
  );
}

function syncExamAnswerToProgress(sess, q, selected) {
  if (!sess || sess.mode !== 'exam' || !sess.exam) return;
  if (!sess.exam.seededProgressIds) {
    sess.exam.seededProgressIds = new Set();
  }
  const selArr = normalizeSelected(selected);
  const alreadySeeded = sess.exam.seededProgressIds.has(q.id);
  const hasExisting = Boolean(storage.getProgress(q.id));

  // 仅同步刷题时未刷过的题目，保留已有的刷题进度记录
  if (hasExisting && !alreadySeeded) return;

  if (selArr.length === 0) {
    if (alreadySeeded) {
      storage.clearProgress([q.id]);
      sess.exam.seededProgressIds.delete(q.id);
    }
    return;
  }

  const ok = isAnswerCorrect(q, selArr);
  const savedSel = q.type === 'multiple' ? selArr : selArr[0];
  sess.exam.seededProgressIds.add(q.id);
  storage.recordAnswer(q.id, savedSel, ok);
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
        syncExamAnswerToProgress(sess, q, savedSel);
      } else {
        wrongCount += 1;
        storage.addWrong(q.id);
        // 考试答错时，即使刷题时曾答对，也算作错误并覆盖进度记录
        storage.recordAnswer(q.id, savedSel, false);
      }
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
  badge.textContent = res.passed ? t('result.pass') : t('result.fail');
  badge.className = `result-badge ${res.passed ? 'is-pass' : 'is-fail'}`;

  $('result-score').textContent = String(res.score);
  $('result-pass-line').textContent = t('result.passLine', {
    total: res.questions.length,
    pass: res.passScore
  });
  $('result-subtitle').textContent = t('result.usedTime', { time: formatDuration(res.usedSeconds) });
  $('result-correct').textContent = String(res.correctCount);
  $('result-wrong').textContent = String(res.wrongCount);
  $('result-unanswered').textContent = String(res.unansweredCount);
  $('result-time').textContent = formatDuration(res.usedSeconds);

  const wrongOrBlank = res.questions.filter((q) => !res.answers[q.id].isCorrect);
  const reviewWrongBtn = $('btn-review-wrong');
  reviewWrongBtn.disabled = wrongOrBlank.length === 0;
  reviewWrongBtn.textContent =
    wrongOrBlank.length > 0
      ? t('result.reviewWrong', { count: wrongOrBlank.length })
      : t('result.noWrong');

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
    showToast(t('toast.noWrongReview'));
    return;
  }
  startSession({
    mode: 'exam-review',
    getTitle: () => (onlyWrong ? t('session.reviewWrongTitle') : t('session.reviewAllTitle')),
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

  $('quiz-mode-title').textContent = getSessionTitle(sess);
  $('quiz-sub-status').textContent = t('quiz.subStatus', { num, total });
  $('quiz-progress-fill').style.width = `${Math.round((num / total) * 100)}%`;

  const isExam = sess.mode === 'exam';
  const isReview = sess.mode === 'exam-review';

  $('btn-exam-submit-top').classList.toggle('hidden', !isExam);
  updateExamTimerDisplay();

  const isFav = storage.isFavorite(q.id);
  const favBtn = $('btn-toggle-fav');
  favBtn.classList.toggle('is-active-fav', isFav);
  favBtn.setAttribute('aria-label', isFav ? t('aria.favRemove') : t('aria.favAdd'));

  const helperBar = $('quiz-helper-bar');
  helperBar.classList.toggle('hidden', isExam || isReview);
  $('wrap-auto-next').classList.toggle('hidden', isExam || isReview);
  $('btn-remove-wrong').classList.toggle('hidden', sess.mode !== 'wrong');

  const resetBtn = $('btn-reset-current');
  if (sess.mode === 'wrong') {
    resetBtn.textContent = t('quiz.resetWrong');
    resetBtn.classList.remove('hidden');
  } else if (sess.usePersistedProgress) {
    resetBtn.textContent = t('quiz.resetProgress');
    resetBtn.classList.remove('hidden');
  } else {
    resetBtn.classList.add('hidden');
  }

  $('q-type-badge').textContent = i18n.getQuestionTypeLabel(q);
  $('q-cat-badge').textContent = getCategoryDisplayName(q);
  $('q-wrong-badge').classList.toggle('hidden', !storage.isWrong(q.id));
  $('q-stem').textContent = `${num}. ${q.question}`;

  // 题干配图渲染（含点击全屏灯箱放大）
  const stemImgWrap = $('q-image-wrap');
  const stemImgSrc = getQuestionImage(q);
  if (stemImgSrc) {
    stemImgWrap.innerHTML = `
      <button type="button" class="question-image-btn" aria-label="${escapeHtml(t('aria.zoomStem'))}">
        <img src="${escapeHtml(stemImgSrc)}" alt="${escapeHtml(t('quiz.stemImageAlt'))}" loading="lazy" class="question-image">
        <span class="image-zoom-hint">${ICONS.zoom}<span>${escapeHtml(t('quiz.zoomHint'))}</span></span>
      </button>
    `;
    stemImgWrap.querySelector('.question-image-btn').addEventListener('click', () => {
      openLightbox(stemImgSrc, t('quiz.stemImageCaption', { num }));
    });
    stemImgWrap.classList.remove('hidden');
  } else {
    stemImgWrap.innerHTML = '';
    stemImgWrap.classList.add('hidden');
  }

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

  const gradeAnim =
    uiState.pendingGradeFeedback && uiState.pendingGradeFeedback.questionId === q.id
      ? uiState.pendingGradeFeedback
      : null;

  const isImgOptions = hasOptionImages(q);
  const optionsEl = $('q-options');
  optionsEl.innerHTML = '';
  optionsEl.classList.toggle('is-image-grid', isImgOptions);

  getOptionKeys(q).forEach((key) => {
    const optImgSrc = getOptionImage(q, key);
    const optText = q.options && q.options[key] ? String(q.options[key]) : '';
    const isKeySelected = selectedKeys.includes(key);
    const isKeyCorrect = correctKeys.includes(key);
    const displayKey = q.type === 'judge' ? (key === 'T' ? '✓' : '✗') : key;

    let stateClass = '';
    let animClass = '';
    const locked = isSubmitted && !isExam;
    if (locked) {
      if (isKeyCorrect) {
        stateClass = 'is-correct';
        if (gradeAnim && (gradeAnim.isCorrect || isKeyCorrect)) {
          animClass = 'anim-correct';
        }
      } else if (isKeySelected && !isKeyCorrect) {
        stateClass = 'is-wrong';
        if (gradeAnim && !gradeAnim.isCorrect) {
          animClass = 'anim-wrong';
        }
      }
    } else if (isKeySelected) {
      stateClass = 'is-selected';
    }

    if (optImgSrc) {
      const card = document.createElement('div');
      card.className = `option-card-img${isMultiple ? ' is-multi' : ''}${stateClass ? ` ${stateClass}` : ''}${animClass ? ` ${animClass}` : ''}`;
      card.dataset.optKey = key;

      const selectLabel = locked
        ? isKeyCorrect
          ? t('quiz.optCorrect')
          : isKeySelected
          ? t('quiz.optWrong')
          : t('quiz.optLabel', { key: displayKey })
        : isKeySelected
        ? t('quiz.optSelected', { key: displayKey })
        : t('quiz.optSelect', { key: displayKey });

      card.innerHTML = `
        <button type="button" class="option-img-preview-btn" aria-label="${escapeHtml(t('aria.zoomOption', { key: displayKey }))}">
          <img src="${escapeHtml(optImgSrc)}" alt="${escapeHtml(t('quiz.optImageAlt', { key: displayKey }))}" loading="lazy" class="option-img">
          <span class="option-zoom-pill" aria-hidden="true">${ICONS.zoom}</span>
        </button>
        <button type="button" class="option-img-select-btn" ${locked ? 'disabled' : ''}>
          <span class="option-key">${escapeHtml(displayKey)}</span>
          <span class="option-img-label">${escapeHtml(optText || selectLabel)}</span>
        </button>
      `;

      card.querySelector('.option-img-preview-btn').addEventListener('click', () => {
        openLightbox(
          optImgSrc,
          t('quiz.optCaption', { key: displayKey }),
          locked
            ? null
            : {
                label: t('quiz.optLightboxSelect', { key: displayKey }),
                onSelect: () => {
                  closeLightbox();
                  handleOptionSelect(key);
                }
              }
        );
      });

      card.querySelector('.option-img-select-btn').addEventListener('click', () => {
        handleOptionSelect(key);
      });

      optionsEl.appendChild(card);
      return;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `option-btn${isMultiple ? ' is-multi' : ''}${stateClass ? ` ${stateClass}` : ''}${animClass ? ` ${animClass}` : ''}`;
    btn.dataset.optKey = key;
    if (locked) btn.disabled = true;

    btn.innerHTML = `
      <span class="option-key">${escapeHtml(displayKey)}</span>
      <span class="option-text">${escapeHtml(optText)}</span>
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
      ? t('quiz.feedbackUnanswered')
      : rec.isCorrect
      ? t('quiz.feedbackCorrect')
      : t('quiz.feedbackWrong');
    $('q-feedback-answer').textContent = t('quiz.correctAnswer', { answer: getCorrectAnswerText(q) });

    const expText = getExplanationText(q);
    const expEl = $('q-feedback-explanation');
    if (expText) {
      const label = i18n.getExplanationLabel(q);
      expEl.innerHTML = `<span class="exp-label">${escapeHtml(label)}：</span>${escapeHtml(expText)}`;
      expEl.classList.remove('hidden');
    } else {
      expEl.classList.add('hidden');
    }

    if (gradeAnim) {
      replayAnimation(fbEl, 'anim-reveal');
    }

    const hintEl = $('q-auto-next-hint');
    const barEl = $('q-auto-next-bar');
    const fillEl = $('q-auto-next-bar-fill');
    if (uiState.autoNextPending && rec.isCorrect) {
      if (hintEl) hintEl.classList.remove('hidden');
      if (barEl) barEl.classList.remove('hidden');
      if (fillEl) {
        fillEl.style.setProperty('--auto-next-duration', `${AUTO_NEXT_DELAY_MS}ms`);
        fillEl.classList.remove('is-draining');
        void fillEl.offsetWidth;
        fillEl.classList.add('is-draining');
      }
    } else {
      hideAutoNextIndicator();
    }
  } else {
    fbEl.classList.add('hidden');
    hideAutoNextIndicator();
  }

  if (uiState.pendingQuestionTransition) {
    const dirClass =
      uiState.pendingQuestionTransition === 'next'
        ? 'q-enter-next'
        : uiState.pendingQuestionTransition === 'prev'
        ? 'q-enter-prev'
        : 'q-enter-jump';
    replayAnimation($('question-card'), dirClass, ['q-enter-next', 'q-enter-prev', 'q-enter-jump']);
    uiState.pendingQuestionTransition = null;
  }
  uiState.pendingGradeFeedback = null;

  $('btn-prev-q').disabled = sess.index === 0;
  const nextBtn = $('btn-next-q');
  if (isExam && sess.index === total - 1) {
    nextBtn.textContent = t('quiz.submitExam');
    nextBtn.disabled = false;
  } else {
    nextBtn.textContent = sess.index === total - 1 ? t('quiz.lastQuestion') : t('quiz.next');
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
    let chosen;
    if (q.type === 'multiple') {
      const cur = normalizeSelected(sess.answers[q.id] && sess.answers[q.id].selected);
      chosen = cur.includes(key) ? cur.filter((k) => k !== key) : cur.concat(key).sort();
    } else {
      chosen = key;
    }
    sess.answers[q.id] = { selected: chosen, submitted: false };
    syncExamAnswerToProgress(sess, q, chosen);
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
      showToast(t('toast.removedWrongAuto'));
    }
  }

  const shouldAutoNext = ok && storage.getSetting('autoNext') && sess.index < sess.questions.length - 1;
  clearAutoNextTimer();
  uiState.autoNextPending = shouldAutoNext;
  uiState.pendingGradeFeedback = {
    questionId: q.id,
    isCorrect: ok,
    selectedKeys: normalizeSelected(selected)
  };

  renderQuizView();

  if (shouldAutoNext) {
    uiState.autoNextTimerId = setTimeout(() => {
      uiState.autoNextTimerId = null;
      uiState.autoNextPending = false;
      if (uiState.currentView === 'quiz' && uiState.session === sess && sess.index < sess.questions.length - 1) {
        navigateQuestion(1);
      }
    }, AUTO_NEXT_DELAY_MS);
  }
}

function navigateQuestion(delta) {
  const sess = uiState.session;
  if (!sess) return;
  clearAutoNextTimer();
  const nextIdx = sess.index + delta;
  if (nextIdx < 0 || nextIdx >= sess.questions.length) return;
  sess.index = nextIdx;
  uiState.pendingQuestionTransition = delta > 0 ? 'next' : 'prev';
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
      const changed = sess.index !== idx;
      sess.index = idx;
      closeModal('modal-sheet');
      if (changed) {
        uiState.pendingQuestionTransition = 'jump';
      }
      renderQuizView();
    });
    grid.appendChild(cell);
  });

  const legend = $('sheet-legend');
  if (isExam) {
    legend.innerHTML = `
      <span class="legend-item"><span class="legend-dot is-selected"></span>${escapeHtml(t('sheet.answered', { count: selectedCnt }))}</span>
      <span class="legend-item"><span class="legend-dot"></span>${escapeHtml(t('sheet.unanswered', { count: unansweredCnt }))}</span>
    `;
  } else {
    legend.innerHTML = `
      <span class="legend-item"><span class="legend-dot is-correct"></span>${escapeHtml(t('sheet.correct', { count: correctCnt }))}</span>
      <span class="legend-item"><span class="legend-dot is-wrong"></span>${escapeHtml(t('sheet.wrong', { count: wrongCnt }))}</span>
      <span class="legend-item"><span class="legend-dot"></span>${escapeHtml(t('sheet.unanswered', { count: unansweredCnt }))}</span>
    `;
  }

  $('sheet-footer').classList.toggle('hidden', !isExam);
  openModal('modal-sheet');
}

// =========================================================================
// 搜题 / 背题模式（仅包含当前已选择的题库范围）
// =========================================================================
function populateSearchCategoryFilter() {
  const select = $('search-cat-filter');
  if (!select) return;
  const prevVal = select.value || 'all';
  select.innerHTML = `<option value="all">${escapeHtml(t('search.allCategories'))}</option>`;
  let stillValid = prevVal === 'all';

  bank.getCategories().forEach((cat) => {
    if (!isCategoryIncluded(cat.categoryId)) return;
    const opt = document.createElement('option');
    opt.value = cat.categoryId;
    opt.textContent = getCategoryDisplayName(cat);
    select.appendChild(opt);
    if (cat.categoryId === prevVal) {
      stillValid = true;
    }
  });

  select.value = stillValid ? prevVal : 'all';
}

function openSearchView() {
  uiState.searchRevealed.clear();
  populateSearchCategoryFilter();
  showView('search');
  renderSearchResults();
}

function buildSearchItemElement(q, idx, keyword, showAllAnswers) {
  const revealed = showAllAnswers || uiState.searchRevealed.has(q.id);
  const correctKeys = getCorrectKeys(q);
  const isFav = storage.isFavorite(q.id);
  const expText = getExplanationText(q);

  const item = document.createElement('article');
  item.className = 'search-item';

  const stemImgSrc = getQuestionImage(q);
  const stemImgHtml = stemImgSrc
    ? `<div class="search-image-wrap">
         <button type="button" class="search-image-btn" data-zoom-src="${escapeHtml(stemImgSrc)}" data-zoom-caption="${escapeHtml(t('search.imageCaption', { num: idx + 1 }))}" aria-label="${escapeHtml(t('aria.zoomStem'))}">
           <img src="${escapeHtml(stemImgSrc)}" alt="${escapeHtml(t('quiz.stemImageAlt'))}" loading="lazy" decoding="async" class="search-image">
           <span class="image-zoom-hint">${ICONS.zoom}<span>${escapeHtml(t('quiz.zoomHint'))}</span></span>
         </button>
       </div>`
    : '';

  const isImgOptions = hasOptionImages(q);
  const optionsHtml = getOptionKeys(q)
    .map((k) => {
      const isAns = revealed && correctKeys.includes(k);
      const keyLabel = q.type === 'judge' ? (k === 'T' ? '✓' : '✗') : `${k}.`;
      const optImgSrc = getOptionImage(q, k);
      const optText = q.options && q.options[k] ? String(q.options[k]) : '';

      if (optImgSrc) {
        return `
          <div class="search-opt search-opt-img-card ${isAns ? 'is-answer' : ''}" data-search-opt="${escapeHtml(k)}">
            <div class="search-opt-img-head">
              <span class="search-opt-key">${escapeHtml(keyLabel)}</span>
              ${optText ? `<span>${highlightText(optText, keyword)}</span>` : ''}
            </div>
            <button type="button" class="search-opt-img-btn" data-zoom-src="${escapeHtml(optImgSrc)}" data-zoom-caption="${escapeHtml(t('quiz.optCaption', { key: k }))}" aria-label="${escapeHtml(t('aria.zoomOption', { key: k }))}">
              <img src="${escapeHtml(optImgSrc)}" alt="${escapeHtml(t('quiz.optImageAlt', { key: k }))}" loading="lazy" decoding="async" class="option-img">
            </button>
          </div>
        `;
      }

      return `
        <div class="search-opt ${isAns ? 'is-answer' : ''}" data-search-opt="${escapeHtml(k)}">
          <span class="search-opt-key">${escapeHtml(keyLabel)}</span>
          <span>${highlightText(optText, keyword)}</span>
        </div>
      `;
    })
    .join('');

  const expLabel = i18n.getExplanationLabel(q);
  const answerBarHtml = `
    <div class="search-answer-bar">
      <div>${escapeHtml(t('quiz.correctAnswer', { answer: getCorrectAnswerText(q) }))}</div>
      ${expText ? `<div class="search-exp"><span class="exp-label">${escapeHtml(expLabel)}：</span>${escapeHtml(expText)}</div>` : ''}
    </div>
  `;
  const answerBlockHtml = revealed
    ? answerBarHtml
    : `<button type="button" class="btn btn-glass search-reveal-btn" data-reveal-id="${escapeHtml(q.id)}">${escapeHtml(t('search.reveal'))}</button>`;

  item.innerHTML = `
    <div class="search-item-head">
      <div class="search-item-badges">
        <span class="search-q-num">#${idx + 1}</span>
        <span class="badge badge-type">${escapeHtml(i18n.getQuestionTypeLabel(q))}</span>
        <span class="badge badge-cat">${escapeHtml(getCategoryDisplayName(q))}</span>
      </div>
      <button type="button" class="glass-icon-btn ${isFav ? 'is-active-fav' : ''}" data-search-fav="${escapeHtml(q.id)}" aria-label="${escapeHtml(isFav ? t('aria.favRemove') : t('aria.favAdd'))}">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
        </svg>
      </button>
    </div>
    <h3 class="search-stem">${highlightText(q.question, keyword)}</h3>
    ${stemImgHtml}
    <div class="search-options${isImgOptions ? ' is-image-grid' : ''}">${optionsHtml}</div>
    ${answerBlockHtml}
  `;

  item.querySelectorAll('[data-zoom-src]').forEach((zoomBtn) => {
    zoomBtn.addEventListener('click', () => {
      openLightbox(zoomBtn.dataset.zoomSrc, zoomBtn.dataset.zoomCaption || t('lightbox.defaultCaption'));
    });
  });

  const favBtn = item.querySelector('[data-search-fav]');
  favBtn.addEventListener('click', () => {
    const added = storage.toggleFavorite(q.id);
    favBtn.classList.toggle('is-active-fav', added);
    favBtn.setAttribute('aria-label', added ? t('aria.favRemove') : t('aria.favAdd'));
    replayAnimation(favBtn, 'anim-fav-pop');
    showToast(added ? t('toast.favAdded') : t('toast.favRemoved'));
  });

  const revealBtn = item.querySelector('[data-reveal-id]');
  if (revealBtn) {
    revealBtn.addEventListener('click', () => {
      uiState.searchRevealed.add(q.id);
      item.querySelectorAll('[data-search-opt]').forEach((optEl) => {
        if (correctKeys.includes(optEl.dataset.searchOpt)) {
          optEl.classList.add('is-answer');
        }
      });
      const tpl = document.createElement('div');
      tpl.innerHTML = answerBarHtml.trim();
      const barEl = tpl.firstElementChild;
      revealBtn.replaceWith(barEl);
      replayAnimation(barEl, 'anim-reveal');
    });
  }

  return item;
}

function appendNextSearchPage() {
  const container = $('search-results');
  if (!container) return;

  const list = uiState.lastFilteredQuestions;
  const start = uiState.searchRenderedCount;
  if (start >= list.length) return;

  disconnectSearchObserver();
  const oldMore = container.querySelector('.search-load-more-wrap');
  if (oldMore) oldMore.remove();

  const end = Math.min(start + SEARCH_PAGE_SIZE, list.length);
  const { keyword, showAllAnswers } = uiState.searchRenderParams;
  const fragment = document.createDocumentFragment();

  for (let i = start; i < end; i += 1) {
    fragment.appendChild(buildSearchItemElement(list[i], i, keyword, showAllAnswers));
  }
  uiState.searchRenderedCount = end;

  if (end < list.length) {
    const remaining = list.length - end;
    const moreWrap = document.createElement('div');
    moreWrap.className = 'search-load-more-wrap';
    moreWrap.innerHTML = `
      <button type="button" class="btn btn-glass search-load-more-btn">${escapeHtml(t('search.loadMore', { remaining }))}</button>
      <span class="search-load-more-hint">${escapeHtml(t('search.loadMoreHint', { shown: end, total: list.length }))}</span>
    `;
    moreWrap.querySelector('.search-load-more-btn').addEventListener('click', appendNextSearchPage);
    fragment.appendChild(moreWrap);
    container.appendChild(fragment);

    if ('IntersectionObserver' in window) {
      uiState.searchObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            appendNextSearchPage();
          }
        },
        { rootMargin: '320px 0px' }
      );
      uiState.searchObserver.observe(moreWrap);
    }
  } else {
    container.appendChild(fragment);
  }
}

function renderSearchResults() {
  const keyword = $('search-input').value.trim();
  const categoryId = $('search-cat-filter').value;
  const type = $('search-type-filter').value;
  const showAllAnswers = $('chk-show-all-answers').checked;

  $('btn-clear-search').classList.toggle('hidden', keyword.length === 0);

  const scopedPool = getScopedQuestions();
  const filtered = bank.search({ keyword, categoryId, type, source: scopedPool });
  uiState.lastFilteredQuestions = filtered;
  uiState.searchRenderedCount = 0;
  uiState.searchRenderParams = { keyword, showAllAnswers };

  $('search-count-sub').textContent = t('search.matchedCount', {
    matched: filtered.length,
    total: scopedPool.length
  });
  $('btn-practice-filtered').disabled = filtered.length === 0;

  disconnectSearchObserver();
  const container = $('search-results');
  container.innerHTML = '';

  if (filtered.length === 0) {
    container.innerHTML = `<div class="search-item search-empty">${escapeHtml(t('search.empty'))}</div>`;
    return;
  }

  appendNextSearchPage();
}

function scheduleSearchRender() {
  if (uiState.searchDebounceTimerId) {
    clearTimeout(uiState.searchDebounceTimerId);
  }
  uiState.searchDebounceTimerId = setTimeout(() => {
    uiState.searchDebounceTimerId = null;
    renderSearchResults();
  }, 120);
}

// =========================================================================
// 返回与重置
// =========================================================================
function goHomeFromQuiz() {
  if (uiState.session && uiState.session.mode === 'exam') {
    showConfirm(
      t('confirm.exitExamTitle'),
      t('confirm.exitExamDesc'),
      t('confirm.exitExamOk'),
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
      t('confirm.clearWrongTitle'),
      t('confirm.clearWrongDesc', { count: storage.getWrongIds().length }),
      t('confirm.clearWrongOk'),
      () => {
        storage.clearWrong();
        uiState.session = null;
        renderHome();
        showView('home');
        showToast(t('toast.clearedWrong'));
      },
      true
    );
    return;
  }

  if (sess.usePersistedProgress) {
    const label =
      sess.scopeKey === 'all'
        ? t('confirm.clearScopeAll')
        : t('confirm.clearScopeNamed', { name: getSessionTitle(sess) });
    showConfirm(
      t('confirm.clearScopeTitle'),
      t('confirm.clearScopeDesc', { label }),
      t('confirm.clearOk'),
      () => {
        storage.clearProgress(
          sess.questions.map((q) => q.id),
          sess.scopeKey
        );
        sess.index = 0;
        sess.draftMulti = {};
        renderQuizView();
        showToast(t('toast.clearedCurrent'));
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

  $('btn-dismiss-webapp').addEventListener('click', () => {
    webAppManager.dismiss();
  });
  $('btn-install-webapp').addEventListener('click', () => {
    webAppManager.promptInstall();
  });

  ['btn-theme-home', 'btn-theme-quiz', 'btn-theme-result', 'btn-theme-search'].forEach((id) => {
    $(id).addEventListener('click', () => {
      const { effective } = themeManager.toggleQuick();
      showToast(effective === 'dark' ? t('toast.themeDark') : t('toast.themeLight'));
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
    replayAnimation($('btn-toggle-fav'), 'anim-fav-pop');
    showToast(added ? t('toast.favAdded') : t('toast.favRemoved'));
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
    showToast(t('toast.removedWrong'));
    if (uiState.session.questions.length === 0) {
      uiState.session = null;
      renderHome();
      showView('home');
    } else {
      if (uiState.session.index >= uiState.session.questions.length) {
        uiState.session.index = uiState.session.questions.length - 1;
      }
      uiState.pendingQuestionTransition = 'next';
      renderQuizView();
    }
  });

  $('btn-reset-current').addEventListener('click', handleResetCurrentProgress);

  $('exam-count-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const total = getScopedQuestions().length;
    const val = chip.dataset.count;
    const num = val === 'all' ? total : parseInt(val, 10);
    $('exam-custom-count').value = String(Math.min(num, total));
    document.querySelectorAll('#exam-count-chips .chip').forEach((c) => {
      c.classList.toggle('active', c === chip);
    });
  });

  $('exam-custom-count').addEventListener('input', () => {
    const total = getScopedQuestions().length;
    const val = parseInt($('exam-custom-count').value, 10);
    document.querySelectorAll('#exam-count-chips .chip').forEach((c) => {
      const chipNum = c.dataset.count === 'all' ? total : parseInt(c.dataset.count, 10);
      c.classList.toggle('active', chipNum === val);
    });
  });

  $('btn-start-exam').addEventListener('click', startMockExam);

  // 灯箱事件绑定
  $('btn-close-lightbox').addEventListener('click', closeLightbox);
  $('btn-lightbox-zoom').addEventListener('click', toggleLightboxZoom);
  $('lightbox-img').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleLightboxZoom();
  });
  $('btn-lightbox-select').addEventListener('click', () => {
    const cb = uiState.lightboxSelectCallback;
    if (typeof cb === 'function') cb();
  });
  $('lightbox-stage').addEventListener('click', (e) => {
    if (e.target === $('lightbox-stage')) {
      closeLightbox();
    }
  });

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
  $('search-input').addEventListener('compositionstart', () => {
    uiState.searchComposing = true;
  });
  $('search-input').addEventListener('compositionend', () => {
    uiState.searchComposing = false;
    scheduleSearchRender();
  });
  $('search-input').addEventListener('input', () => {
    const hasText = $('search-input').value.trim().length > 0;
    $('btn-clear-search').classList.toggle('hidden', !hasText);
    if (!uiState.searchComposing) {
      scheduleSearchRender();
    }
  });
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
    const count = uiState.lastFilteredQuestions.length;
    startSession({
      mode: 'filtered',
      getTitle: () => t('session.filteredTitle', { count }),
      usePersistedProgress: false,
      questions: uiState.lastFilteredQuestions.slice()
    });
  });

  $('btn-open-scope').addEventListener('click', openScopeModal);
  $('btn-save-scope').addEventListener('click', saveScopeModal);

  $('btn-open-settings').addEventListener('click', () => {
    $('setting-auto-next').checked = storage.getSetting('autoNext');
    $('setting-remove-wrong').checked = storage.getSetting('removeWrongOnCorrect');
    i18n.apply();
    themeManager.apply();
    openModal('modal-settings');
  });

  $('locale-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !btn.dataset.localeVal) return;
    i18n.setLocale(btn.dataset.localeVal);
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
      t('confirm.clearAllProgressTitle'),
      t('confirm.clearAllProgressDesc'),
      t('confirm.clearOk'),
      () => {
        storage.clearProgress();
        closeModal('modal-settings');
        renderHome();
        showToast(t('toast.clearedAllProgress'));
      },
      true
    );
  });

  $('btn-clear-wrong').addEventListener('click', () => {
    showConfirm(
      t('confirm.clearWrongTitle'),
      t('confirm.clearWrongSimpleDesc', { count: storage.getWrongIds().length }),
      t('confirm.clearOk'),
      () => {
        storage.clearWrong();
        closeModal('modal-settings');
        renderHome();
        showToast(t('toast.clearedWrong'));
      },
      true
    );
  });

  $('btn-clear-favorites').addEventListener('click', () => {
    showConfirm(
      t('confirm.clearFavTitle'),
      t('confirm.clearFavDesc', { count: storage.getFavoriteIds().length }),
      t('confirm.clearOk'),
      () => {
        storage.clearFavorites();
        closeModal('modal-settings');
        renderHome();
        showToast(t('toast.clearedFav'));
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
        if (backdrop.id === 'modal-lightbox') {
          closeLightbox();
        } else {
          closeModal(backdrop.id);
        }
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
    if (e.key.toLowerCase() === 'g' && $('modal-sheet').classList.contains('is-open')) {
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
    replayAnimation($('btn-toggle-fav'), 'anim-fav-pop');
    showToast(added ? t('toast.favAdded') : t('toast.favRemoved'));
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
  i18n.init();
  uiState.i18nReady = true;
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
