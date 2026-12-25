/**
 * 本地学习进度与偏好持久化模块（localStorage，无 UI 依赖）
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

const DEFAULT_STORAGE_KEY = 'can_exam_practice_v1';

export class ExamStorage {
  constructor(storageKey = DEFAULT_STORAGE_KEY) {
    this.storageKey = storageKey;
    this.data = this.load();
  }

  getDefaultData() {
    return {
      progress: {},
      lastIndex: {},
      wrongIds: [],
      favoriteIds: [],
      settings: {
        autoNext: false,
        removeWrongOnCorrect: true,
        theme: 'system',
        locale: 'auto',
        webappGuideDismissed: false,
        scopeConfigured: false,
        optionalCategories: {
          cat6: true,
          cat7: true
        }
      }
    };
  }

  load() {
    const defaults = this.getDefaultData();
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      const savedOptional =
        parsed && parsed.settings && typeof parsed.settings.optionalCategories === 'object' && parsed.settings.optionalCategories
          ? parsed.settings.optionalCategories
          : {};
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
              : 'system',
          locale:
            parsed && parsed.settings && ['auto', 'zh-CN', 'zh-TW', 'en'].includes(parsed.settings.locale)
              ? parsed.settings.locale
              : 'auto',
          webappGuideDismissed: Boolean(parsed && parsed.settings && parsed.settings.webappGuideDismissed),
          scopeConfigured: Boolean(parsed && parsed.settings && parsed.settings.scopeConfigured),
          optionalCategories: {
            cat6: typeof savedOptional.cat6 === 'boolean' ? savedOptional.cat6 : true,
            cat7: typeof savedOptional.cat7 === 'boolean' ? savedOptional.cat7 : true,
            ...savedOptional
          }
        }
      };
    } catch (err) {
      console.warn('读取本地存储失败，已使用默认状态:', err);
      return defaults;
    }
  }

  save() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    } catch (err) {
      console.warn('保存本地存储失败:', err);
    }
  }

  pruneUnknownIds(hasIdFn) {
    this.data.wrongIds = this.data.wrongIds.filter((id) => hasIdFn(id));
    this.data.favoriteIds = this.data.favoriteIds.filter((id) => hasIdFn(id));
    this.save();
  }

  getProgress(questionId) {
    return this.data.progress[questionId] || null;
  }

  recordAnswer(questionId, selected, isCorrect) {
    this.data.progress[questionId] = {
      selected,
      isCorrect,
      updatedAt: Date.now()
    };
    this.save();
  }

  clearProgress(questionIds = null, scopeKey = null) {
    if (Array.isArray(questionIds)) {
      questionIds.forEach((id) => {
        delete this.data.progress[id];
      });
      if (scopeKey) {
        this.data.lastIndex[scopeKey] = 0;
      }
    } else {
      this.data.progress = {};
      this.data.lastIndex = {};
    }
    this.save();
  }

  getLastIndex(scopeKey) {
    return this.data.lastIndex[scopeKey];
  }

  setLastIndex(scopeKey, index) {
    this.data.lastIndex[scopeKey] = index;
    this.save();
  }

  getWrongIds() {
    return this.data.wrongIds.slice();
  }

  isWrong(questionId) {
    return this.data.wrongIds.includes(questionId);
  }

  addWrong(questionId) {
    if (!this.data.wrongIds.includes(questionId)) {
      this.data.wrongIds.unshift(questionId);
      this.save();
    }
  }

  removeWrong(questionId) {
    const idx = this.data.wrongIds.indexOf(questionId);
    if (idx >= 0) {
      this.data.wrongIds.splice(idx, 1);
      this.save();
      return true;
    }
    return false;
  }

  clearWrong() {
    this.data.wrongIds = [];
    this.save();
  }

  getFavoriteIds() {
    return this.data.favoriteIds.slice();
  }

  isFavorite(questionId) {
    return this.data.favoriteIds.includes(questionId);
  }

  toggleFavorite(questionId) {
    const idx = this.data.favoriteIds.indexOf(questionId);
    if (idx >= 0) {
      this.data.favoriteIds.splice(idx, 1);
      this.save();
      return false;
    }
    this.data.favoriteIds.unshift(questionId);
    this.save();
    return true;
  }

  clearFavorites() {
    this.data.favoriteIds = [];
    this.save();
  }

  getSetting(key) {
    return this.data.settings[key];
  }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this.save();
  }

  computeStats(questionIds) {
    let answered = 0;
    let correct = 0;
    questionIds.forEach((id) => {
      const rec = this.data.progress[id];
      if (rec) {
        answered += 1;
        if (rec.isCorrect) correct += 1;
      }
    });
    const wrong = answered - correct;
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : null;
    return { total: questionIds.length, answered, correct, wrong, accuracy };
  }
}
