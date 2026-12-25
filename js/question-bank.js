/**
 * 独立题库调用模块（无 UI 依赖）
 *
 * 负责读取 ./data/manifest.json 及各分类/总题库 JSON、
 * 题目检索、随机抽题、答案解析与判题逻辑（支持单选、判断及预留多选）。
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

export function shuffleArray(list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function getQuestionTypeLabel(q) {
  if (q && q.typeLabel) return q.typeLabel;
  if (q && q.type === 'judge') return '判断题';
  if (q && q.type === 'multiple') return '多选题';
  return '单选题';
}

export function getOptionKeys(q) {
  return Object.keys((q && q.options) || {});
}

export function getCorrectKeys(q) {
  if (!q) return [];
  if (q.type === 'multiple') {
    if (Array.isArray(q.answer)) {
      return q.answer
        .map((k) => String(k).trim().toUpperCase())
        .filter(Boolean)
        .sort();
    }
    const raw = String(q.answer || '').toUpperCase().trim();
    if (raw.includes(',') || raw.includes(' ')) {
      return raw.split(/[\s,，、]+/).filter(Boolean).sort();
    }
    return raw.split('').filter(Boolean).sort();
  }
  return [String(q.answer)];
}

export function normalizeSelected(selected) {
  if (Array.isArray(selected)) {
    return selected.map(String).slice().sort();
  }
  if (selected == null || selected === '') return [];
  return [String(selected)];
}

export function isAnswerCorrect(q, selected) {
  const sel = normalizeSelected(selected);
  const ans = getCorrectKeys(q);
  if (sel.length !== ans.length) return false;
  return sel.every((k, i) => k === ans[i]);
}

export function getCorrectAnswerText(q) {
  const keys = getCorrectKeys(q);
  const opts = (q && q.options) || {};
  if (q && q.type === 'judge') {
    const k = keys[0];
    return q.answerText || opts[k] || k;
  }
  if (q && q.type === 'multiple') {
    return keys.map((k) => (opts[k] ? `${k}. ${opts[k]}` : k)).join('；');
  }
  const k = keys[0];
  return opts[k] ? `${k}（${opts[k]}）` : k;
}

export function getExplanationText(q) {
  if (!q) return '';
  return q.explanation || q.correction || q.analysis || q.explain || q.remark || '';
}

export function getExplanationLabel(q) {
  if (q && q.type === 'judge' && String(q.answer) === 'F') {
    return '正确应为';
  }
  return '解析';
}

export function getQuestionImage(q) {
  if (!q || typeof q.image !== 'string') return '';
  return q.image.trim();
}

export function getOptionImage(q, key) {
  if (!q || !q.optionImages || typeof q.optionImages[key] !== 'string') return '';
  return q.optionImages[key].trim();
}

export function hasOptionImages(q) {
  if (!q || !q.optionImages || typeof q.optionImages !== 'object') return false;
  return Object.values(q.optionImages).some((v) => typeof v === 'string' && v.trim().length > 0);
}

export class QuestionBank {
  /**
   * @param {Object} [options]
   * @param {string} [options.basePath='./data'] 题库 JSON 目录相对路径
   * @param {typeof fetch} [options.fetchImpl] 自定义 fetch 实现（便于测试或扩展）
   */
  constructor(options = {}) {
    this.basePath = (options.basePath || './data').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl || ((url, init) => fetch(url, init));
    this.manifest = null;
    this.allQuestions = [];
    this.questionMap = new Map();
    this.categoryCache = new Map();
    this.categoryMetaMap = new Map();
  }

  resolveDataUrl(filename) {
    const segments = String(filename)
      .replace(/^\/+/, '')
      .split('/')
      .map((part) => encodeURIComponent(part));
    return `${this.basePath}/${segments.join('/')}`;
  }

  async fetchJson(url) {
    const res = await this.fetchImpl(url, { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${url})`);
    }
    return res.json();
  }

  async loadManifest() {
    const manifest = await this.fetchJson(this.resolveDataUrl('manifest.json'));
    if (!manifest || !Array.isArray(manifest.categories)) {
      throw new Error('manifest.json 格式无效');
    }
    this.manifest = manifest;
    this.categoryMetaMap.clear();
    manifest.categories.forEach((cat) => {
      this.categoryMetaMap.set(cat.categoryId, cat);
    });
    return manifest;
  }

  async loadAll() {
    if (!this.manifest) {
      await this.loadManifest();
    }
    const allFile = this.manifest.allQuestionsFile || 'all_questions.json';
    const raw = await this.fetchJson(this.resolveDataUrl(allFile));
    const questions = Array.isArray(raw) ? raw : raw && raw.questions;
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error(`${allFile} 未包含有效题目`);
    }

    this.allQuestions = questions;
    this.questionMap.clear();
    questions.forEach((q) => {
      this.questionMap.set(q.id, q);
    });

    return {
      manifest: this.manifest,
      questions: this.allQuestions.slice()
    };
  }

  async loadCategory(categoryId) {
    if (this.categoryCache.has(categoryId)) {
      return this.categoryCache.get(categoryId).slice();
    }
    const meta = this.categoryMetaMap.get(categoryId);
    if (meta && meta.file) {
      try {
        const raw = await this.fetchJson(this.resolveDataUrl(meta.file));
        const list = Array.isArray(raw) ? raw : raw && raw.questions;
        if (Array.isArray(list) && list.length > 0) {
          this.categoryCache.set(categoryId, list);
          return list.slice();
        }
      } catch (err) {
        console.warn(`独立加载分类文件 ${meta.file} 失败，已回退至总题库索引:`, err);
      }
    }
    const fallback = this.allQuestions.filter((q) => q.categoryId === categoryId);
    this.categoryCache.set(categoryId, fallback);
    return fallback.slice();
  }

  getManifest() {
    return this.manifest;
  }

  getCategories() {
    return this.manifest ? this.manifest.categories.slice() : [];
  }

  getCategoryMeta(categoryId) {
    return this.categoryMetaMap.get(categoryId) || null;
  }

  getCategoryShortName(questionOrCatId) {
    const catId = typeof questionOrCatId === 'string' ? questionOrCatId : questionOrCatId && questionOrCatId.categoryId;
    const meta = catId ? this.categoryMetaMap.get(catId) : null;
    if (meta) return meta.shortName || meta.category;
    if (typeof questionOrCatId === 'object' && questionOrCatId && questionOrCatId.category) {
      return questionOrCatId.category;
    }
    return '未分类';
  }

  getAllQuestions() {
    return this.allQuestions.slice();
  }

  getQuestionById(id) {
    return this.questionMap.get(id) || null;
  }

  hasQuestion(id) {
    return this.questionMap.has(id);
  }

  getQuestionsByCategory(categoryId) {
    return this.allQuestions.filter((q) => q.categoryId === categoryId);
  }

  getQuestionsByIds(ids) {
    return (ids || []).map((id) => this.questionMap.get(id)).filter(Boolean);
  }

  getBreakdown() {
    const counts = {
      single: 0,
      judge: 0,
      multiple: 0,
      total: this.allQuestions.length
    };
    this.allQuestions.forEach((q) => {
      if (q.type === 'single') counts.single += 1;
      else if (q.type === 'judge') counts.judge += 1;
      else if (q.type === 'multiple') counts.multiple += 1;
    });
    return counts;
  }

  sample(count, source = this.allQuestions) {
    const pool = shuffleArray(source);
    const limit = Math.max(1, Math.min(count || pool.length, pool.length));
    return pool.slice(0, limit);
  }

  search({ keyword = '', categoryId = 'all', type = 'all', source = null } = {}) {
    const kw = String(keyword || '').trim().toLowerCase();
    const list = Array.isArray(source) ? source : this.allQuestions;
    return list.filter((q) => {
      if (categoryId !== 'all' && q.categoryId !== categoryId) return false;
      if (type !== 'all' && q.type !== type) return false;
      if (!kw) return true;
      if (String(q.question || '').toLowerCase().includes(kw)) return true;
      return Object.values(q.options || {}).some((val) => String(val).toLowerCase().includes(kw));
    });
  }
}

export function createQuestionBank(options) {
  return new QuestionBank(options);
}
