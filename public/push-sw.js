// Push handling, imported into the generated service worker.
self.addEventListener('push', (event) => {
  let data = { title: 'Mäuschen & Herz', body: 'Neue Nachricht 💕', url: './#/' }
  try {
    data = { ...data, ...event.data.json() }
  } catch (e) {
    /* plain text payload */
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      vibrate: [120, 60, 120],
      data: { url: data.url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url ?? './', self.registration.scope).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) return client.focus()
      }
      return self.clients.openWindow(url)
    }),
  )
})
