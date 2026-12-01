import { http } from "../api/http.js";
import { cache as defaultCache, CacheStore } from "../api/cache.js";

/**
 * Generic CRUD service over one json-server resource.
 * GET requests go through the cache; writes invalidate the resource.
 */
export class ItemService {
  constructor(resource, { client = http, cache = defaultCache } = {}) {
    this.resource = resource;
    this.http = client;
    this.cache = cache;
  }

  /** @returns {Promise<{ items: object[], total: number }>} */
  async list(params = {}, { force = false } = {}) {
    const key = CacheStore.key(this.resource, params);
    const cached = force ? null : this.cache.get(key);
    if (cached) {
      return { ...cached, fromCache: true };
    }
    const response = await this.http.get(this.resource, { params });
    const total = Number(response.headers["x-total-count"] ?? response.data.length);
    const result = { items: response.data, total };
    this.cache.set(key, result);
    return { ...result, fromCache: false };
  }

  async all() {
    const { items } = await this.list();
    return items;
  }

  async get(id, { force = false } = {}) {
    const key = CacheStore.key(`${this.resource}/${id}`);
    const cached = force ? null : this.cache.get(key);
    if (cached) {
      return cached;
    }
    const { data } = await this.http.get(`${this.resource}/${id}`);
    this.cache.set(key, data);
    return data;
  }

  async create(data) {
    const response = await this.http.post(this.resource, data);
    this.cache.invalidate(this.resource);
    return response.data;
  }

  async patch(id, data) {
    const response = await this.http.patch(`${this.resource}/${id}`, data);
    this.cache.invalidate(this.resource);
    return response.data;
  }
}
