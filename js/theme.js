/**
 * 浏览器自适应夜间模式管理模块
 *
 * 通过 window.matchMedia('(prefers-color-scheme: dark)') 监听系统外观变化，
 * 同步 <html data-theme>、CSS color-scheme 与移动端 <meta name="theme-color">。
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

const THEME_COLORS = {
  light: '#eef3fb',
  dark: '#090e1a'
};

export class ThemeManager {
  constructor({ getPreference, setPreference, onChange } = {}) {
    this.getPreference = getPreference || (() => 'system');
    this.setPreference = setPreference || (() => {});
    this.onChange = onChange || (() => {});
    this.mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    this.handleSystemChange = () => this.apply();
  }

  init() {
    if (this.mediaQuery) {
      if (typeof this.mediaQuery.addEventListener === 'function') {
        this.mediaQuery.addEventListener('change', this.handleSystemChange);
      } else if (typeof this.mediaQuery.addListener === 'function') {
        this.mediaQuery.addListener(this.handleSystemChange);
      }
    }
    this.apply();
  }

  getSystemTheme() {
    return this.mediaQuery && this.mediaQuery.matches ? 'dark' : 'light';
  }

  getEffectiveTheme() {
    const pref = this.getPreference();
    if (pref === 'light' || pref === 'dark') return pref;
    return this.getSystemTheme();
  }

  apply() {
    const preference = this.getPreference();
    const effective = this.getEffectiveTheme();
    const root = document.documentElement;

    if (preference === 'light' || preference === 'dark') {
      root.setAttribute('data-theme', preference);
    } else {
      root.removeAttribute('data-theme');
    }

    root.setAttribute('data-resolved-theme', effective);
    root.style.colorScheme = effective;

    this.syncMetaThemeColor(effective);
    this.onChange({ preference, effective });
  }

  syncMetaThemeColor(effective) {
    let meta = document.querySelector('meta[name="theme-color"][data-dynamic-theme]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.setAttribute('data-dynamic-theme', 'true');
      document.head.appendChild(meta);
    }
    meta.content = THEME_COLORS[effective] || THEME_COLORS.light;
  }

  setMode(mode) {
    const valid = ['system', 'light', 'dark'].includes(mode) ? mode : 'system';
    this.setPreference(valid);
    this.apply();
    return { preference: valid, effective: this.getEffectiveTheme() };
  }

  toggleQuick() {
    const next = this.getEffectiveTheme() === 'dark' ? 'light' : 'dark';
    return this.setMode(next);
  }
}
