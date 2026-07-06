// Aoun service worker. Minimal for now: it makes the app installable and is the
// home for push notifications later. It deliberately does not cache aggressively
// so live updates are always served.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// A fetch handler is required for installability. Pass through to the network.
self.addEventListener("fetch", () => {
  // No-op: let the browser handle the request normally.
});

// Push handlers (wired end to end in the Web Push step).
self.addEventListener("push", (event) => {
  let payload = { title: "Aoun", body: "Your call has an update." };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    // Keep the default payload.
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: payload.url ? { url: payload.url } : undefined,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/app";
  event.waitUntil(self.clients.openWindow(url));
});
