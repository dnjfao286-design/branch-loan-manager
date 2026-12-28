/* 지사 대여금 관리 PWA 서비스 워커 v3 — network-first · 구버전 자동 갱신 */
var CACHE_NAME = 'branch-loan-manager-v3';
var PRECACHE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(PRECACHE.map(function (u) {
        return fetch(new Request(u, { cache: 'no-store' })).then(function (res) {
          if (res && res.ok) return cache.put(u, res);
        }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      var olds = keys.filter(function (k) { return k.indexOf('branch-loan-manager') === 0 && k !== CACHE_NAME; });
      return Promise.all(olds.map(function (k) { return caches.delete(k); })).then(function () { return olds.length > 0; });
    }).then(function (hadOld) {
      return self.clients.claim().then(function () { return hadOld; });
    }).then(function (hadOld) {
      if (!hadOld) return;
      // 이전 버전(v1/v2) 화면이 열려 있으면 온라인일 때 새 index.html로 즉시 새로고침
      return fetch('./version.json', { cache: 'no-store' }).then(function (r) {
        if (!r || !r.ok) return;
        return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
          list.forEach(function (c) {
            try { c.postMessage({ type: 'BL_SW_ACTIVATED', cache: CACHE_NAME }); } catch (e) {}
            try { if (c.navigate) c.navigate(c.url); } catch (e) {}
          });
        });
      }).catch(function () {});
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // HTML(문서)은 항상 네트워크에서 최신본을 가져온다 (HTTP 캐시도 무시)
  if (req.mode === 'navigate' || url.pathname === '/branch-loan-manager/' || /\/index\.html$/.test(url.pathname)) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) { return hit || Response.error(); });
      })
    );
    return;
  }

  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || Response.error(); });
    })
  );
});
