// Shows what the shop sends when its page is closed, and opens the page behind it. It keeps nothing for later: a shop with
// old prices is worse than one that needs the internet. What is sent stands in src/server/notifications/push.ts

self.addEventListener('push', (event) => {
  const { title, body, url, tag, lang, dir } = event.data.json();
  // The next news about the same order takes the place of the last, and is heard again
  const about = { body, tag, renotify: true, lang, dir, icon: '/icon-192.png', data: { url } };
  event.waitUntil(self.registration.showNotification(title, about));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin);
  if (url.origin !== self.location.origin) return;
  const open = async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const page = pages.find((one) => one.url === url.href);
    return page ? page.focus() : self.clients.openWindow(url.href);
  };
  event.waitUntil(open());
});
