// Remembered until the browser is closed. Storage can be blocked, then it only holds for this page.

export function remember(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {}
}

export function recall(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
