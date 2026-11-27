import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, errorMessage } from "../api/client";

export interface PollingState<T> {
  data: T | null; // last good data (kept when a refresh fails)
  error: ApiError | null; // error of the latest attempt, null once a refresh succeeds
  lastUpdated: Date | null;
  refresh: () => Promise<void>;
}

/**
 * Loads data with `fetcher` and, if `intervalMs` is set, keeps it fresh.
 * Used by the map (3 s), the dashboard and the shuttle page (10 s), and the
 * user list (no interval: loads once, refreshed after changes).
 *
 * - Requests never overlap. If a refresh is asked for while one is running (e.g.
 *   right after the user's own change), it runs again as soon as that one
 *   finishes, so the screen can't end on a response that started before the change.
 * - The next poll is scheduled only after the previous one finished (setTimeout,
 *   not setInterval), while the tab is visible.
 * - Hidden tab: polling pauses. Visible again: refresh immediately, then resume.
 *
 * `fetcher` must be a stable function (e.g. one from api/endpoints.ts).
 */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs: number | null): PollingState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const inFlight = useRef(false);
  const runAgain = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) {
      runAgain.current = true;
      return;
    }
    inFlight.current = true;
    try {
      do {
        runAgain.current = false;
        try {
          setData(await fetcher());
          setLastUpdated(new Date());
          setError(null);
        } catch (err) {
          setError(err instanceof ApiError ? err : new ApiError(errorMessage(err), 0, "unknown_error"));
        }
      } while (runAgain.current);
    } finally {
      inFlight.current = false;
    }
  }, [fetcher]);

  useEffect(() => {
    if (intervalMs === null) {
      void refresh(); // load once
      return;
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = () => {
      clearTimeout(timer); // never more than one pending timer
      if (!stopped && document.visibilityState === "visible") timer = setTimeout(tick, intervalMs);
    };
    const tick = async () => {
      await refresh();
      schedule();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void tick();
      else clearTimeout(timer);
    };

    void tick();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [refresh, intervalMs]);

  return { data, error, lastUpdated, refresh };
}
