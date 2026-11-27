/**
 * Base URL of the Django API, without a trailing slash.
 * Resolved once in vite.config.ts from VITE_API_BASE_URL, API_BASE_URL or
 * REACT_APP_API_BASE_URL (first one set), default http://127.0.0.1:8000.
 */
export const API_BASE_URL: string = __API_BASE_URL__;

/** How often the warehouse map asks the API for changes (brief: within 5 seconds). */
export const MAP_POLL_INTERVAL_MS = 3000;

/** Dashboard and shuttle page refresh interval. */
export const SLOW_POLL_INTERVAL_MS = 10_000;
