import { PATIENCE_MS } from './result';

/** Whether this browser can show a message while the page is closed. On an iPhone it can only on the Home Screen. */
export const canNotify = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** An iPad says that it is a Mac, but no Mac can be touched. */
export const isApplePhone = () =>
  /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * Asks for the permission and gives this device as its push service knows it. Null: it was refused, or the browser cannot.
 * Only to be called when somebody has pressed something, otherwise no browser asks.
 */
export async function thisDevice(key: string) {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return null;
    const silence = new Promise<null>((end) => setTimeout(end, PATIENCE_MS, null));
    return await Promise.race([subscribe(key), silence]);
  } catch {
    return null;
  }
}

async function subscribe(key: string) {
  await navigator.serviceWorker.register('/sw.js');
  const { pushManager } = await navigator.serviceWorker.ready;
  const before = await pushManager.getSubscription();
  const ask = () => pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const found = await ask().catch(async () => {
    await before?.unsubscribe(); // it was made with an earlier key of the shop
    return ask();
  });
  if (found.endpoint !== before?.endpoint) forgetAll(); // what we remember was promised to an address that is gone
  const { endpoint = '', keys } = found.toJSON();
  return { endpoint, p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' };
}

const saved = async () => {
  const worker = canNotify() ? await navigator.serviceWorker.getRegistration() : undefined;
  return worker?.pushManager.getSubscription();
};
/** Where this device is reached. Nothing, if it was never asked, or if the permission was taken away since. */
export const thisEndpoint = async () => (await saved().catch(() => null))?.endpoint;

/** What this browser remembers about it. Its own service would only say that there is a device, not for whom. */
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
};

const FOLLOWS = 'follows';
const followed = () => (read(FOLLOWS) ?? '').split(' ').filter(Boolean);
/** The numbers of the orders that this device follows, the last twenty. */
export const isFollowed = (number: number) => followed().includes(String(number));
export const rememberFollowed = (number: number) =>
  write(FOLLOWS, [...followed().slice(-19), String(number)].join(' '));

const TEAM = 'notifies';
/** For whom of the team this device is notified. */
export const notifiesFor = () => read(TEAM);
export const rememberNotifies = (userId: string | null) => write(TEAM, userId);

function forgetAll() {
  write(FOLLOWS, null);
  write(TEAM, null);
}

/**
 * Whoever uses this browser next hears nothing about our orders. Its service forgets the device at once, and the shop does
 * when it wants to tell it something the next time.
 */
export async function forgetDevice() {
  forgetAll();
  const silence = new Promise((end) => setTimeout(end, 3000));
  await Promise.race([saved().then((device) => device?.unsubscribe()), silence]).catch(() => {});
}
