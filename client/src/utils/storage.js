const sessionFallback = new Map();

export function readStorage(key, fallback = []) {
  if (typeof window === "undefined") return fallback;
  try {
    const value = sessionFallback.has(key) ? sessionFallback.get(key) : JSON.parse(localStorage.getItem(key));
    if (value == null || (Array.isArray(fallback) && !Array.isArray(value))) return fallback;
    return value;
  } catch {
    return sessionFallback.get(key) ?? fallback;
  }
}

export function writeStorage(key, value) {
  if (typeof window === "undefined") return false;
  let persisted = true;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    sessionFallback.delete(key);
  } catch {
    // Keep carts and request receipts usable in this tab when storage is full
    // or blocked. Never retain customer state in the server-rendering process.
    sessionFallback.set(key, value);
    persisted = false;
  }
  window.dispatchEvent(new CustomEvent("legacy-storage", { detail: { key, value } }));
  return persisted;
}
