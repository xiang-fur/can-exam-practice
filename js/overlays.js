/**
 * 弹窗、确认框、轻提示与图片灯箱控制器（解耦 UI 覆盖层状态管理）
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

import { prefersReducedMotion } from './utils.js';

const DEFAULT_MODAL_CLOSE_MS = 250;

export class OverlayManager {
  constructor({ t, modalCloseMs = DEFAULT_MODAL_CLOSE_MS } = {}) {
    this.t = typeof t === 'function' ? t : (k) => k;
    this.modalCloseMs = modalCloseMs;
    this.toastTimerId = null;
    this.modalCloseTimers = new Map();
    this.confirmCallback = null;
    this.lightboxSelectCallback = null;
  }

  getEl(id) {
    return document.getElementById(id);
  }

  showToast(msg) {
    const el = this.getEl('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    if (this.toastTimerId) clearTimeout(this.toastTimerId);
    this.toastTimerId = setTimeout(() => {
      el.classList.remove('is-visible');
      this.toastTimerId = null;
    }, 2200);
  }

  openModal(id) {
    const el = this.getEl(id);
    if (!el) return;
    const pendingTimer = this.modalCloseTimers.get(id);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      this.modalCloseTimers.delete(id);
    }
    el.classList.remove('hidden');
    void el.offsetWidth;
    el.classList.add('is-open');
  }

  closeModal(id, onAfterClose = null) {
    const el = this.getEl(id);
    if (!el) {
      if (typeof onAfterClose === 'function') onAfterClose();
      return;
    }
    const pendingTimer = this.modalCloseTimers.get(id);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      this.modalCloseTimers.delete(id);
    }
    el.classList.remove('is-open');

    if (el.classList.contains('hidden')) {
      if (typeof onAfterClose === 'function') onAfterClose();
      return;
    }

    const delay = prefersReducedMotion() ? 0 : this.modalCloseMs;
    const timer = setTimeout(() => {
      el.classList.add('hidden');
      this.modalCloseTimers.delete(id);
      if (typeof onAfterClose === 'function') onAfterClose();
    }, delay);
    this.modalCloseTimers.set(id, timer);
  }

  isAnyModalOpen() {
    return Boolean(document.querySelector('.modal-backdrop.is-open'));
  }

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop.is-open').forEach((el) => {
      if (el.id === 'modal-lightbox') {
        this.closeLightbox();
      } else {
        this.closeModal(el.id);
      }
    });
    this.confirmCallback = null;
  }

  showConfirm(title, desc, okText, onConfirm, isDanger = true) {
    const titleEl = this.getEl('confirm-title');
    const descEl = this.getEl('confirm-desc');
    const okBtn = this.getEl('btn-confirm-ok');
    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = desc;
    if (okBtn) {
      okBtn.textContent = okText || this.t('confirm.ok');
      okBtn.className = isDanger ? 'btn btn-danger' : 'btn btn-primary';
    }
    this.confirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    this.openModal('modal-confirm');
  }

  runConfirm() {
    const fn = this.confirmCallback;
    this.confirmCallback = null;
    this.closeModal('modal-confirm');
    if (typeof fn === 'function') fn();
  }

  cancelConfirm() {
    this.confirmCallback = null;
    this.closeModal('modal-confirm');
  }

  resetLightboxState() {
    this.lightboxSelectCallback = null;
    const img = this.getEl('lightbox-img');
    if (img) img.classList.remove('is-zoomed');
    const zoomBtn = this.getEl('btn-lightbox-zoom');
    if (zoomBtn) zoomBtn.textContent = this.t('lightbox.zoomIn');
    const selectBtn = this.getEl('btn-lightbox-select');
    if (selectBtn) selectBtn.classList.add('hidden');
  }

  openLightbox(src, caption = '', selectAction = null) {
    if (!src) return;
    this.resetLightboxState();
    const titleText = caption || this.t('lightbox.defaultCaption');
    const img = this.getEl('lightbox-img');
    if (img) {
      img.src = src;
      img.alt = titleText;
    }
    const captionEl = this.getEl('lightbox-caption');
    if (captionEl) captionEl.textContent = titleText;

    const selectBtn = this.getEl('btn-lightbox-select');
    if (selectBtn) {
      if (selectAction && typeof selectAction.onSelect === 'function') {
        this.lightboxSelectCallback = selectAction.onSelect;
        selectBtn.textContent = selectAction.label || this.t('lightbox.selectItem');
        selectBtn.classList.remove('hidden');
      } else {
        selectBtn.classList.add('hidden');
      }
    }

    this.openModal('modal-lightbox');
  }

  closeLightbox() {
    this.lightboxSelectCallback = null;
    this.closeModal('modal-lightbox', () => this.resetLightboxState());
  }

  runLightboxSelect() {
    const fn = this.lightboxSelectCallback;
    this.closeLightbox();
    if (typeof fn === 'function') fn();
  }

  toggleLightboxZoom() {
    const img = this.getEl('lightbox-img');
    if (!img) return;
    const zoomed = img.classList.toggle('is-zoomed');
    const zoomBtn = this.getEl('btn-lightbox-zoom');
    if (zoomBtn) {
      zoomBtn.textContent = zoomed ? this.t('lightbox.zoomOut') : this.t('lightbox.zoomIn');
    }
  }
}
