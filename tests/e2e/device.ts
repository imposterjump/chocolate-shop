import { type Page, test } from '@playwright/test';

// A device that no service knows, for the tests about notifications. It stays for as long as its tab is open

/** WebKit on a PC gives nobody the permission. */
export const inEdge = () =>
  test.skip(test.info().project.use.defaultBrowserType === 'webkit', 'It gives no such permission');

/** What the browser answers when somebody is asked, and a device that no service knows. */
export const pretend = (page: Page, answer: NotificationPermission, isBroken = false) =>
  page.addInitScript(
    ([answer, isBroken]) => {
      let now = (sessionStorage.getItem('permission') ?? 'default') as NotificationPermission;
      Object.defineProperty(Notification, 'permission', { get: () => now });
      Notification.requestPermission = async () => {
        document.body.dataset.asked = String(Number(document.body.dataset.asked ?? 0) + 1);
        now = answer;
        sessionStorage.setItem('permission', answer);
        return answer;
      };
      const endpoint = `https://fcm.googleapis.com/fcm/send/${sessionStorage.getItem('device') ?? crypto.randomUUID()}`;
      const device = {
        endpoint,
        toJSON: () => ({ endpoint, keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) } }),
        unsubscribe: async () => {
          sessionStorage.removeItem('device');
          return true;
        },
      } as unknown as PushSubscription;
      PushManager.prototype.subscribe = async () => {
        if (isBroken) throw new Error('No service');
        sessionStorage.setItem('device', endpoint.split('/').at(-1) ?? '');
        return device;
      };
      PushManager.prototype.getSubscription = async () => (sessionStorage.getItem('device') ? device : null);
    },
    [answer, isBroken] as const,
  );
