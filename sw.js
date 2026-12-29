/**
 * LuccApp - Service Worker Offline-First (PWA)
 * Caché resiliente con timeout ante señal rural débil ("Lie-Fi"),
 * pre-caché de SDKs/CDNs clave y soporte nativo Web Push + App Badge.
 */

const CACHE_VERSION = "luccapp-v1.14.0";
const APP_SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=1.14.0",
  "./app.js?v=1.14.0",
  "./firebase-config.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon.svg",
  "./icons/hero-day.jpg?v=1.11.0",
  "./icons/hero-night.jpg?v=1.11.0",
  "./icons/section-growth.jpg?v=1.11.0",
  "./icons/section-vaccines.jpg?v=1.11.0",
  "./icons/section-evolution.jpg?v=1.11.0",
  "./icons/section-memories.jpg?v=1.11.0",
];

// Librerías críticas pre-cacheadas en segundo plano para abrir 100% offline
const CDN_PRECACHE_ASSETS = [
  "https://cdn.tailwindcss.com",
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js",
  "https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js",
  "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js",
];

// Dominios que nunca deben interceptarse porque manejan auth / sincronización en tiempo real
const BYPASS_HOSTNAMES = [
  "firestore.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "accounts.google.com",
  "apis.google.com",
  "firebaseinstallations.googleapis.com",
  "fcmregistrations.googleapis.com",
];

// Librerías CDN estáticas cacheables para uso offline
const CACHEABLE_CDN_HOSTS = [
  "cdn.tailwindcss.com",
  "cdn.jsdelivr.net",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "www.gstatic.com",
];

const NETWORK_TIMEOUT_MS = 2500;
const CDN_TIMEOUT_MS = 5000;

function fetchWithTimeout(request, timeoutMs, init = undefined) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const options = init
    ? { ...init, signal: controller.signal }
    : { signal: controller.signal };

  return fetch(request, options).finally(() => clearTimeout(timer));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shellCache = await caches.open(APP_SHELL_CACHE);
      await shellCache.addAll(APP_SHELL_ASSETS);

      // Pre-cachear librerías CDN en best-effort (si una falla, no impide instalar el SW)
      const runtimeCache = await caches.open(RUNTIME_CACHE);
      await Promise.allSettled(
        CDN_PRECACHE_ASSETS.map(async (url) => {
          try {
            const res = await fetchWithTimeout(url, CDN_TIMEOUT_MS);
            if (res && (res.ok || res.type === "opaque")) {
              await runtimeCache.put(url, res);
            }
          } catch (_) {}
        })
      );

      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function matchShellCache(request) {
  const exact = await caches.match(request);
  if (exact) return exact;
  return caches.match(request, { ignoreSearch: true });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Dejar pasar peticiones internas de Firebase Auth / Firestore / FCM
  if (BYPASS_HOSTNAMES.some((host) => url.hostname.includes(host))) {
    return;
  }

  // 1. Navegación HTML: Network-First con timeout de 2.5s (vence señal rural débil "Lie-Fi")
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS, {
            cache: "no-cache",
          });
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put("./index.html", copy));
            return response;
          }
        } catch (_) {}

        const cached =
          (await caches.match("./index.html")) ||
          (await caches.match("./")) ||
          (await matchShellCache(request));
        return cached || fetch(request);
      })()
    );
    return;
  }

  // 2. Assets locales del mismo origen
  if (url.origin === self.location.origin) {
    // Imágenes e íconos versionados: Cache-First instantáneo
    if (
      url.pathname.includes("/icons/") ||
      /\.(png|jpg|jpeg|webp|svg|ico)$/i.test(url.pathname)
    ) {
      event.respondWith(
        (async () => {
          const cached = await matchShellCache(request);
          if (cached) return cached;
          try {
            const response = await fetchWithTimeout(request, CDN_TIMEOUT_MS);
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(APP_SHELL_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          } catch (_) {
            return cached;
          }
        })()
      );
      return;
    }

    // Código de la app (CSS, JS, manifest, config): Network-First con timeout 2.5s + respaldo caché
    event.respondWith(
      (async () => {
        try {
          const response = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS, {
            cache: "no-cache",
          });
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put(request, copy));
            return response;
          }
        } catch (_) {}

        const cached = await matchShellCache(request);
        if (cached) return cached;
        return fetch(request);
      })()
    );
    return;
  }

  // 3. Librerías CDN, SDKs Firebase y fuentes: Cache-First instantáneo con respaldo de red
  if (CACHEABLE_CDN_HOSTS.some((host) => url.hostname.includes(host))) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        try {
          const response = await fetchWithTimeout(request, CDN_TIMEOUT_MS);
          if (response && (response.ok || response.type === "opaque")) {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        } catch (_) {
          return cached || new Response("", { status: 504, statusText: "Offline" });
        }
      })()
    );
  }
});

/* ============================================================================
   NOTIFICACIONES WEB PUSH (FCM + CLOUDFLARE WORKER CRON) Y APP BADGE
   ============================================================================ */

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { notification: { title: "LuccApp", body: event.data?.text() || "" } };
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || "LuccApp — Recordatorio";
  const body =
    notif.body ||
    data.body ||
    "Tienes tomas o gotitas pendientes de registrar hoy.";
  const tag = data.tag || "luccapp-feeding-reminder";
  const url = data.url || "./index.html#tomas";
  const badgeCount = Number(data.badgeCount);

  const tasks = [
    self.registration.showNotification(title, {
      body,
      icon: "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
      tag,
      renotify: true,
      data: { url },
    }),
  ];

  if (
    self.navigator &&
    typeof self.navigator.setAppBadge === "function" &&
    !Number.isNaN(badgeCount)
  ) {
    if (badgeCount > 0) {
      tasks.push(self.navigator.setAppBadge(badgeCount).catch(() => {}));
    } else if (typeof self.navigator.clearAppBadge === "function") {
      tasks.push(self.navigator.clearAppBadge().catch(() => {}));
    }
  }

  event.waitUntil(Promise.all(tasks));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "./index.html#tomas";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            client.navigate(targetUrl).catch(() => {});
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
