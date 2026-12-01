/**
 * Request cache: in-memory Map backed by localStorage, with a TTL.
 * Keys look like "GET /t5_courses?_page=1&_limit=6"; writes invalidate a whole resource.
 */
const PREFIX = "devpath:cache:";

export class CacheStore {
  constructor({ ttl = 5 * 60 * 1000, storage = window.localStorage } = {}) {
    this.ttl = ttl;
    this.storage = storage;
    this.memory = new Map();
  }

  static key(url, params = {}) {
    const query = new URLSearchParams();
    Object.keys(params)
      .sort()
      .forEach((name) => {
        const value = params[name];
        if (value === undefined || value === null || value === "") {
          return;
        }
        (Array.isArray(value) ? value : [value]).forEach((v) => query.append(name, String(v)));
      });
    const qs = query.toString();
    return `GET ${url}${qs ? `?${qs}` : ""}`;
  }

  get(key) {
    let entry = this.memory.get(key);
    if (!entry) {
      try {
        entry = JSON.parse(this.storage.getItem(PREFIX + key));
      } catch {
        entry = null;
      }
      if (entry) {
        this.memory.set(key, entry);
      }
    }
    if (!entry) {
      return null;
    }
    if (Date.now() - entry.time > this.ttl) {
      this.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value) {
    const entry = { time: Date.now(), value };
    this.memory.set(key, entry);
    try {
      this.storage.setItem(PREFIX + key, JSON.stringify(entry));
    } catch {
      // quota exceeded — memory cache still works
    }
  }

  delete(key) {
    this.memory.delete(key);
    this.storage.removeItem(PREFIX + key);
  }

  /** Drop every cached request of a resource, e.g. invalidate("/t5_courses") */
  invalidate(resource) {
    const match = (key) => key.startsWith(`GET ${resource}`);
    [...this.memory.keys()].filter(match).forEach((key) => this.memory.delete(key));
    Object.keys(this.storage)
      .filter((key) => key.startsWith(PREFIX) && match(key.slice(PREFIX.length)))
      .forEach((key) => this.storage.removeItem(key));
  }
}

export const cache = new CacheStore();
