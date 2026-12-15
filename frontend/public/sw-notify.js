// Loaded by the service worker (workbox importScripts). Tapping a streak reminder opens or focuses the app.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/learn', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(windows => {
    const open = windows.find(client => client.url.startsWith(self.location.origin));
    return open ? open.focus().then(client => ('navigate' in client ? client.navigate(target) : client)) : self.clients.openWindow(target);
  }));
});
