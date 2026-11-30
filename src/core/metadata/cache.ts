import { SearchMode, SearchResponse } from "./types";

const CACHE_TTL = 10 * 60 * 1000;
const CACHE_MAX = 60;

/** Where the cache is kept between sessions. */
const STORE_KEY = "ranku:search-cache:v1";
const SAVE_DELAY = 400;

type Entry = { at: number; value: SearchResponse };

const cache = new Map<string, Entry>();
const inFlight = new Map<string, Promise<SearchResponse>>();

export function cacheKey(mode: SearchMode, query: string) {
  return `${mode}:${query.trim().toLowerCase()}`;
}

/**
 * Fills the cache from the last session. A query answered before is answered
 * instantly after a reload, and the same answer is there with no connection.
 * Anything stale, corrupt or unreadable is simply left out.
 */
const hydrate = (): void => {
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw) as [string, Entry][];
    const now = Date.now();
    entries.forEach(([key, entry]) => {
      if (!entry || typeof entry.at !== "number") return;
      if (now - entry.at > CACHE_TTL) return;
      if (cache.size >= CACHE_MAX) return;
      cache.set(key, entry);
    });
  } catch {
    /* A cache that cannot be read is just a cold cache. */
  }
};

let saveTimer: ReturnType<typeof setTimeout> | null = null;

const save = () => {
  if (typeof localStorage === "undefined") return;
  saveTimer = null;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify([...cache.entries()]));
  } catch {
    /* Full or blocked storage: the in-memory cache still works. */
  }
};

/** Writes are coalesced: a burst of searches is one storage write. */
const scheduleSave = () => {
  if (typeof localStorage === "undefined" || saveTimer !== null) return;
  saveTimer = setTimeout(save, SAVE_DELAY);
};

hydrate();

export function readCache(key: string): SearchResponse | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_TTL) {
    cache.delete(key);
    scheduleSave();
    return undefined;
  }
  return hit.value;
}

export function writeCache(key: string, value: SearchResponse) {
  cache.set(key, { at: Date.now(), value });
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  scheduleSave();
}

export function getInFlight(key: string) {
  return inFlight.get(key);
}

export function setInFlight(key: string, task: Promise<SearchResponse>) {
  inFlight.set(key, task);
}

export function clearInFlight(key: string) {
  inFlight.delete(key);
}

export function clearCaches() {
  cache.clear();
  inFlight.clear();
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    /* Nothing to do: the next write replaces it anyway. */
  }
}
