import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { getLocations } from "../../api/endpoints";
import type { WarehouseLocation } from "../../api/types";
import { MAP_POLL_INTERVAL_MS } from "../../config";

export interface LocationsState {
  locations: WarehouseLocation[] | null; // last good data (kept when a refresh fails)
  error: ApiError | null; // error of the latest attempt, null once a refresh succeeds
  lastUpdated: Date | null;
  refresh: () => Promise<void>;
}

/**
 * Keeps the warehouse map up to date by polling GET /api/locations/.
 *
 * - Requests never overlap. If a refresh is asked for while one is running (e.g.
 *   right after the user's own load), it runs again as soon as that one finishes,
 *   so the map can't show a response that started before the operation.
 * - The next poll is scheduled only after the previous one finished (setTimeout,
 *   not setInterval), every `intervalMs` while the tab is visible.
 * - Hidden tab: polling pauses. Visible again: refresh immediately, then resume.
 */
export function useLocations(intervalMs = MAP_POLL_INTERVAL_MS): LocationsState {
  const [locations, setLocations] = useState<WarehouseLocation[] | null>(null);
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
          setLocations(await getLocations());
          setLastUpdated(new Date());
          setError(null);
        } catch (err) {
          setError(err instanceof ApiError ? err : new ApiError(errorMessage(err), 0, "unknown_error"));
        }
      } while (runAgain.current);
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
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

  return { locations, error, lastUpdated, refresh };
}
