/**
 * LuccApp - Service Worker (PWA)
 * Caché básico del App Shell y librerías estáticas para carga instantánea y soporte offline.
 */

const CACHE_VERSION = "luccapp-v1.13.0";
const APP_SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=1.13.0",
  "./app.js?v=1.13.0",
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

// Dominios que nunca deben interceptarse porque manejan auth / sincronización en tiempo real
const BYPASS_HOSTNAMES = [
  "firestore.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "accounts.google.com",
  "apis.google.com",
  "firebaseinstallations.googleapis.com",
];

// Librerías CDN estáticas cacheables para uso offline
const CACHEABLE_CDN_HOSTS = [
  "cdn.tailwindcss.com",
  "cdn.jsdelivr.net",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "www.gstatic.com",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(APP_SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .then(() => self.skipWaiting())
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

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Dejar pasar peticiones internas de Firebase Auth / Firestore
  if (BYPASS_HOSTNAMES.some((host) => url.hostname.includes(host))) {
    return;
  }

  // Navegación HTML: Network-first sin caché HTTP viejo, con respaldo offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put("./index.html", copy));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Assets locales del mismo origen: Network-First sin caché HTTP viejo, con respaldo offline
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Librerías CDN y fuentes: Cache-First con actualización en caché de ejecución
  if (CACHEABLE_CDN_HOSTS.some((host) => url.hostname.includes(host))) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === "opaque")) {
              const copy = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
      })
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

