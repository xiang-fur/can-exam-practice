/**
 * WebApp (PWA) 适配与非强制安装引导管理模块
 *
 * 负责注册离线 Service Worker、监听 beforeinstallprompt / appinstalled、
 * 识别独立 WebApp 运行模式与设备平台，并在用户关闭引导后永久记录不再显示。
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

export class WebAppManager {
  constructor({ isDismissed, setDismissed, onChange, onInstalled, t } = {}) {
    this.isDismissed = isDismissed || (() => false);
    this.setDismissed = setDismissed || (() => {});
    this.onChange = onChange || (() => {});
    this.onInstalled = onInstalled || (() => {});
    this.t = typeof t === 'function' ? t : null;
    this.deferredPrompt = null;
    this.standaloneQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
  }

  tr(key, fallback) {
    return this.t ? this.t(key) : fallback;
  }

  init() {
    this.registerServiceWorker();
    this.syncStandaloneAttr();

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.deferredPrompt = e;
        this.emit();
      });

      window.addEventListener('appinstalled', () => {
        this.deferredPrompt = null;
        this.setDismissed(true);
        this.syncStandaloneAttr();
        this.emit();
        this.onInstalled();
      });

      if (this.standaloneQuery) {
        const handleDisplayChange = () => {
          this.syncStandaloneAttr();
          this.emit();
        };
        if (typeof this.standaloneQuery.addEventListener === 'function') {
          this.standaloneQuery.addEventListener('change', handleDisplayChange);
        } else if (typeof this.standaloneQuery.addListener === 'function') {
          this.standaloneQuery.addListener(handleDisplayChange);
        }
      }
    }

    this.emit();
  }

  registerServiceWorker() {
    if (
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator) ||
      window.location.protocol === 'file:'
    ) {
      return;
    }
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
        console.warn('Service Worker 注册失败:', err);
      });
    });
  }

  isStandalone() {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (this.standaloneQuery && this.standaloneQuery.matches) ||
        window.navigator.standalone === true
    );
  }

  syncStandaloneAttr() {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute(
      'data-webapp-standalone',
      this.isStandalone() ? 'true' : 'false'
    );
  }

  getPlatform() {
    if (typeof navigator === 'undefined') return 'desktop';
    const ua = navigator.userAgent || '';
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }

  shouldShowGuide() {
    if (this.isStandalone()) return false;
    if (this.isDismissed()) return false;
    return true;
  }

  getGuideInfo() {
    const platform = this.getPlatform();
    const canOneTapInstall = Boolean(this.deferredPrompt);

    if (canOneTapInstall) {
      return {
        platform,
        canOneTapInstall: true,
        title: this.tr('webapp.installTitle', '添加到主屏幕，离线全屏刷题'),
        desc: this.tr('webapp.installDesc', '安装为桌面 WebApp 后，可无地址栏全屏刷题，断网也能正常使用全部题库。'),
        actionLabel: this.tr('webapp.installBtn', '立即添加到主屏幕')
      };
    }

    if (platform === 'ios') {
      return {
        platform,
        canOneTapInstall: false,
        title: this.tr('webapp.iosTitle', '添加到主屏幕'),
        desc: this.tr('webapp.iosDesc', '点击浏览器菜单中的「分享」图标，向下滑动选择「添加到主屏幕」，即可全屏离线刷题。'),
        actionLabel: ''
      };
    }

    if (platform === 'android') {
      return {
        platform,
        canOneTapInstall: false,
        title: this.tr('webapp.androidTitle', '添加到手机主屏幕'),
        desc: this.tr('webapp.androidDesc', '点击浏览器右上角「菜单」，选择「添加到主屏幕」或「安装应用」，即可全屏离线刷题。'),
        actionLabel: ''
      };
    }

    return {
      platform,
      canOneTapInstall: false,
      title: this.tr('webapp.desktopTitle', '支持安装为独立 WebApp'),
      desc: this.tr('webapp.desktopDesc', '点击浏览器地址栏右侧安装图标（或浏览器菜单中的「添加到程序坞 / 安装应用」），即可离线独立窗口刷题。'),
      actionLabel: ''
    };
  }

  async promptInstall() {
    if (!this.deferredPrompt) return false;
    const promptEvent = this.deferredPrompt;
    this.deferredPrompt = null;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted') {
        this.setDismissed(true);
        this.emit();
        return true;
      }
    } catch (err) {
      console.warn('调用浏览器安装弹窗失败:', err);
    }
    this.emit();
    return false;
  }

  dismiss() {
    this.setDismissed(true);
    this.emit();
  }

  emit() {
    this.onChange({
      visible: this.shouldShowGuide(),
      standalone: this.isStandalone(),
      info: this.getGuideInfo()
    });
  }
}
