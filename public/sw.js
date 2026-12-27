// Service worker van de app.
// Voor nu alleen nodig zodat de app installeerbaar is op het beginscherm.
// Alles komt rechtstreeks van internet; offline werken volgt later.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Geen eigen cache: de browser haalt alles gewoon op.
});
