import axios from "axios";
import { ApiError } from "./errors.js";
import { staticAdapter } from "./static-adapter.js";

/**
 * Base http client.
 *  - dev (`npm run dev:vite`): real json-server on http://localhost:5174
 *  - production build: VITE_API_URL if set, otherwise the static adapter reads
 *    the same api/db.json (GitHub Pages has no server) and emulates json-server.
 *  - `?fail=writes` in the page URL makes POST/PATCH fail — used to demo rollbacks.
 */
const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:5174" : "");
const params = new URLSearchParams(window.location.search);

export const isStaticMode = !API_URL || params.get("api") === "static";

export const http = axios.create({
  baseURL: isStaticMode ? "" : API_URL,
  timeout: 8000,
  headers: { "Content-Type": "application/json" },
  ...(isStaticMode ? { adapter: staticAdapter } : {})
});

const failWrites = params.get("fail") === "writes";
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

http.interceptors.request.use(async (config) => {
  if (failWrites && config.method !== "get") {
    await delay(700);
    throw new ApiError("Simulated server error (?fail=writes)", { status: 500 });
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(ApiError.from(error))
);
