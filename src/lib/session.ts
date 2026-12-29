// Remembered until the tab is closed. Storage can be blocked, then it only holds for this page.

export function remember(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {}
}

export function forget(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {}
}

export function recall(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
