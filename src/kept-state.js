import { useEffect, useRef } from "react";

// Work in progress survives a page reload: iOS may drop the page while the app waits in the background (a call, the
// camera) and load it again on return. sessionStorage ends with the app, so a new launch still starts empty, at TODAY.
export function readKept(key, valid, fallback, storage) {
  try {
    const saved = JSON.parse((storage || sessionStorage).getItem(key));
    return saved && valid(saved) ? saved : fallback;
  } catch { return fallback; }
}

// A copy exists only while the page is hidden, so an old one can never come back later.
export function syncKept(key, value, hidden, storage) {
  try {
    (storage || sessionStorage).removeItem(key);
    if (hidden) (storage || sessionStorage).setItem(key, JSON.stringify(value));
  } catch {}
}

export function useKept(key, value) {
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => {
    const sync = () => syncKept(key, latest.current, document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [key]);
}
