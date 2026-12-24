/**
 * WebApp 离线缓存 Service Worker
 *
 * 采用 Network-First（网络优先、离线回退缓存）策略：
 * 在线时自动获取最新题库与界面更新，断网或弱网时仍可完整离线刷题。
 *
 * SPDX-License-Identifier: LicenseRef-MITNC-1.0
 */

const CACHE_NAME = 'can-exam-practice-v1';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './js/question-bank.js',
  './js/storage.js',
  './js/theme.js',
  './js/webapp.js',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './data/manifest.json',
  './data/all_questions.json',
  './data/cat1_pass_overview.json',
  './data/cat2_training_assessment.json',
  './data/cat3_pass_usage.json',
  './data/cat4_points_management.json',
  './data/cat5_basic_knowledge.json',
  './data/cat6_escort_personnel.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        })
      )
  );
});
