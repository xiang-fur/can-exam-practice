/**
 * 自适应视口与屏幕比例监听模块（仅更新根元素布局元属性，绝不刷新或中断刷题）
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

function computeLayoutBucket(width) {
  if (width < 360) return 'ultra-narrow';
  if (width < 640) return 'compact';
  if (width < 768) return 'regular';
  if (width < 960) return 'tablet';
  if (width < 1280) return 'desktop';
  if (width < 1600) return 'wide';
  return 'ultrawide';
}

export class ResponsiveLayoutManager {
  constructor({ onChange = null } = {}) {
    this.onChange = typeof onChange === 'function' ? onChange : null;
    this.rafId = null;
    this.lastSnapshot = null;
    this.handleSchedule = this.scheduleUpdate.bind(this);
  }

  getSnapshot() {
    const vv = window.visualViewport;
    const width = Math.round(vv ? vv.width : window.innerWidth);
    const height = Math.round(vv ? vv.height : window.innerHeight);
    const orientation = width > height ? 'landscape' : 'portrait';
    const layout = computeLayoutBucket(width);
    const shortLandscape = orientation === 'landscape' && height <= 540;
    return { width, height, orientation, layout, shortLandscape };
  }

  applySnapshot(force = false) {
    const snap = this.getSnapshot();
    const prev = this.lastSnapshot;
    const changed =
      force ||
      !prev ||
      prev.layout !== snap.layout ||
      prev.orientation !== snap.orientation ||
      prev.shortLandscape !== snap.shortLandscape;

    const root = document.documentElement;
    root.dataset.layout = snap.layout;
    root.dataset.orientation = snap.orientation;
    root.dataset.shortLandscape = snap.shortLandscape ? 'true' : 'false';

    this.lastSnapshot = snap;
    if (changed && this.onChange) {
      this.onChange(snap, prev);
    }
  }

  scheduleUpdate() {
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.applySnapshot(false);
    });
  }

  init() {
    this.applySnapshot(true);
    window.addEventListener('resize', this.handleSchedule, { passive: true });
    window.addEventListener('orientationchange', this.handleSchedule, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.handleSchedule, { passive: true });
    }
  }

  destroy() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleSchedule);
    window.removeEventListener('orientationchange', this.handleSchedule);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.handleSchedule);
    }
  }
}
