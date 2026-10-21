const CACHE = "terrarun-shell-v4";
const APP_SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => event.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
));

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const request = event.request;
  const url = new URL(request.url);
  const isMapAsset = url.hostname.includes("openfreemap") || url.hostname.includes("openstreetmap") || url.hostname.includes("maptiler");
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put("/", copy)));
      return response;
    }).catch(() => caches.match("/").then((cached) => cached || new Response("You are offline. TerraRun will reconnect when you are back online.", { headers: { "Content-Type": "text/plain" } }))));
    return;
  }
  // Application bundles must prefer the network. The previous cache-first
  // strategy could leave an installed runner on an old game UI forever.
  if (url.origin === self.location.origin) {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, response.clone())));
      return response;
    }).catch(() => caches.match(request).then((cached) => cached || new Response("Offline", { status: 503 }))));
    return;
  }
  if (isMapAsset) {
    event.respondWith(caches.match(request).then((cached) => {
      const network = fetch(request).then((response) => {
        if (response.ok) event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, response.clone())));
        return response;
      }).catch(() => cached || new Response("Offline", { status: 503 }));
      return cached || network;
    }));
  }
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(data.title || "TerraRun", {
    body: data.body || "The city is moving.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: data.event_type || "terrarun-city-update",
    renotify: false,
    data: { url: data.url || "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
    const existing = windows.find((client) => "focus" in client);
    return existing ? existing.focus() : clients.openWindow(event.notification.data?.url || "/");
  }));
});
