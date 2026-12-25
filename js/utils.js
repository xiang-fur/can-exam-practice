/**
 * 通用纯函数工具模块（无业务状态与视图依赖）
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function highlightText(text, keyword) {
  const safe = escapeHtml(text);
  const trimmed = String(keyword || '').trim();
  if (!trimmed) return safe;
  const escapedKw = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe.replace(new RegExp(`(${escapedKw})`, 'gi'), '<mark>$1</mark>');
}

export function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export function replayAnimation(el, className, groupClasses = [className]) {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove(...groupClasses);
  void el.offsetWidth;
  el.classList.add(className);
  const cleanup = () => {
    el.classList.remove(className);
  };
  el.addEventListener('animationend', cleanup, { once: true });
}
