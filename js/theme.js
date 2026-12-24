/**
 * 浏览器自适应夜间模式管理模块
 *
 * 通过 window.matchMedia('(prefers-color-scheme: dark)') 监听系统外观变化，
 * 同步 <html data-theme>、CSS color-scheme、根背景色以及移动端浏览器的
 * <meta name="theme-color"> / <meta name="color-scheme"> 状态栏与底栏外观。
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

const THEME_COLORS = {
  light: '#edf3fb',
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
    const color = THEME_COLORS[effective] || THEME_COLORS.light;
    const root = document.documentElement;

    if (preference === 'light' || preference === 'dark') {
      root.setAttribute('data-theme', preference);
    } else {
      root.removeAttribute('data-theme');
    }

    root.setAttribute('data-resolved-theme', effective);
    root.style.colorScheme = effective;
    root.style.backgroundColor = color;
    if (document.body) {
      document.body.style.backgroundColor = color;
    }

    this.syncBrowserChrome(effective, color);
    this.onChange({ preference, effective });
  }

  replaceMeta(name, id, content) {
    const existing = document.querySelectorAll(`meta[name="${name}"]`);
    existing.forEach((node) => node.remove());

    const meta = document.createElement('meta');
    meta.name = name;
    if (id) meta.id = id;
    meta.content = content;
    document.head.appendChild(meta);
  }

  syncBrowserChrome(effective, color) {
    // 移除所有旧的 theme-color / color-scheme 标签并重新插入单标签，
    // 强制 iOS Safari / Arc / WKWebView 立即重绘顶部状态栏与底部工具栏
    this.replaceMeta('theme-color', 'meta-theme-color', color);
    this.replaceMeta('color-scheme', 'meta-color-scheme', effective);
    this.replaceMeta(
      'apple-mobile-web-app-status-bar-style',
      'meta-apple-status-bar',
      effective === 'dark' ? 'black-translucent' : 'default'
    );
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
