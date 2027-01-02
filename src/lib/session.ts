// What this browser remembers. Storage can be blocked, then it only holds for this page.

// Until the tab is closed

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

// For good
export function stored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}
