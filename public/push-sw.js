// Loaded by the generated service worker (workbox importScripts). Handles the optional lock-screen rest alert.
// iOS requires every push to show a visible notification, so the handler ALWAYS does, whatever the push contained.
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Rest over', {
      body: 'Next set',
      tag: 'rest',
      renotify: true,
      icon: '/icon-192.png',
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => 'focus' in c)
      return open ? open.focus() : self.clients.openWindow('/')
    }),
  )
})
