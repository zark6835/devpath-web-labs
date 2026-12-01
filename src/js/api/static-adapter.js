/**
 * axios adapter that emulates json-server 0.17 on top of the static api/db.json.
 * Used for the GitHub Pages preview, where no Node server can run.
 *
 * Supported (same query syntax as json-server):
 *   GET    /res                field=value (repeatable = OR), field_gte / _lte / _ne / _like,
 *                              q (full-text), _sort / _order, _page / _limit (+ X-Total-Count), _start / _end
 *   GET    /res/:id
 *   POST   /res                -> 201, id = max + 1
 *   PATCH  /res/:id            -> 200, shallow merge
 * Writes are persisted to localStorage, so they survive a reload like json-server's db.json.
 */
const STORAGE_KEY = "devpath:static-db:v1";
const LATENCY = 350; // ms — makes loading states visible, like a real network

let dbPromise = null;

function readWrites() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function saveCollection(db, name) {
  const writes = readWrites();
  writes[name] = db[name];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(writes));
  } catch {
    // storage full or blocked — keep the change in memory only
  }
}

function loadDb() {
  if (!dbPromise) {
    const url = new URL("api/db.json", document.baseURI);
    dbPromise = fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`db.json: HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((db) => ({ ...db, ...readWrites() }))
      .catch((error) => {
        dbPromise = null;
        throw error;
      });
  }
  return dbPromise;
}

const get = (obj, path) => path.split(".").reduce((acc, key) => (acc === null || acc === undefined ? acc : acc[key]), obj);

function matches(item, key, values) {
  const [, field, op] = key.match(/^(.*?)(?:_(gte|lte|ne|like))?$/);
  const actual = get(item, field);
  return values.some((value) => {
    switch (op) {
      case "gte":
        return Number(actual) >= Number(value);
      case "lte":
        return Number(actual) <= Number(value);
      case "ne":
        return String(actual) !== value;
      case "like":
        return new RegExp(value, "i").test(String(actual));
      default:
        return Array.isArray(actual) ? actual.map(String).includes(value) : String(actual) === value;
    }
  });
}

function fullText(item, q) {
  const needle = q.toLowerCase();
  return Object.values(item).some((value) =>
    typeof value === "object" && value !== null ? fullText(value, q) : String(value).toLowerCase().includes(needle)
  );
}

function compare(a, b) {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  return String(a).localeCompare(String(b));
}

function query(list, params) {
  let rows = [...list];
  const filters = new Map();
  for (const [key, value] of params) {
    if (!key.startsWith("_") && key !== "q") {
      filters.set(key, [...(filters.get(key) ?? []), value]);
    }
  }
  for (const [key, values] of filters) {
    rows = rows.filter((item) => matches(item, key, values));
  }

  const q = params.get("q");
  if (q) {
    rows = rows.filter((item) => fullText(item, q));
  }

  const sort = params.get("_sort");
  if (sort) {
    const fields = sort.split(",");
    const orders = (params.get("_order") ?? "").split(",");
    rows.sort((a, b) => {
      for (const [i, field] of fields.entries()) {
        const dir = orders[i] === "desc" ? -1 : 1;
        const result = compare(get(a, field), get(b, field)) * dir;
        if (result) {
          return result;
        }
      }
      return 0;
    });
  }

  const total = rows.length;
  if (params.has("_page")) {
    const limit = Number(params.get("_limit") ?? 10);
    const start = (Number(params.get("_page")) - 1) * limit;
    rows = rows.slice(start, start + limit);
  } else if (params.has("_start") || params.has("_limit")) {
    const start = Number(params.get("_start") ?? 0);
    const end = params.has("_end") ? Number(params.get("_end")) : start + Number(params.get("_limit"));
    rows = rows.slice(start, end);
  }
  return { rows, total };
}

function toParams(config) {
  const params = new URLSearchParams();
  const [, search = ""] = (config.url ?? "").split("?");
  new URLSearchParams(search).forEach((value, key) => params.append(key, value));
  Object.entries(config.params ?? {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") {
      return;
    }
    (Array.isArray(value) ? value : [value]).forEach((v) => params.append(key, String(v)));
  });
  return params;
}

const respond = (config, status, data, headers = {}) => {
  const response = { data, status, statusText: String(status), headers, config, request: {} };
  if (status >= 400) {
    const error = new Error(`Request failed with status code ${status}`);
    error.response = response;
    error.config = config;
    throw error;
  }
  return response;
};

export async function staticAdapter(config) {
  await new Promise((resolve) => setTimeout(resolve, LATENCY));
  const db = await loadDb().catch(() => respond(config, 503, { error: "db.json is unavailable" }));

  const path = (config.url ?? "").split("?")[0].replace(/^\/+|\/+$/g, "");
  const [name, rawId] = path.split("/");
  const collection = db[name];
  if (!Array.isArray(collection)) {
    return respond(config, 404, {});
  }
  const method = (config.method ?? "get").toLowerCase();
  const body = typeof config.data === "string" ? JSON.parse(config.data || "{}") : config.data ?? {};
  const index = rawId === undefined ? -1 : collection.findIndex((item) => String(item.id) === rawId);

  if (method === "get" && rawId === undefined) {
    const { rows, total } = query(collection, toParams(config));
    return respond(config, 200, structuredClone(rows), { "x-total-count": String(total) });
  }
  if (method === "get") {
    return index === -1 ? respond(config, 404, {}) : respond(config, 200, structuredClone(collection[index]));
  }
  if (method === "post") {
    const nextId = collection.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
    const created = { id: nextId, ...body };
    collection.push(created);
    saveCollection(db, name);
    return respond(config, 201, structuredClone(created));
  }
  if ((method === "patch" || method === "put") && index !== -1) {
    collection[index] = method === "put" ? { id: collection[index].id, ...body } : { ...collection[index], ...body };
    saveCollection(db, name);
    return respond(config, 200, structuredClone(collection[index]));
  }
  if (method === "delete" && index !== -1) {
    collection.splice(index, 1);
    saveCollection(db, name);
    return respond(config, 200, {});
  }
  return respond(config, 404, {});
}
