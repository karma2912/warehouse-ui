import RefreshIcon from "@mui/icons-material/Refresh";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "../../api/client";
import { getShuttle } from "../../api/endpoints";
import type { Shuttle } from "../../api/types";
import ShuttleCard from "./ShuttleCard";

const REFRESH_MS = 10_000;

/**
 * Shuttle status page (all roles, read-only). Loads on open, then quietly re-reads
 * every 10 s (which also retries after a network error); "Refresh" reloads now.
 */
export default function ShuttlePage() {
  const [shuttle, setShuttle] = useState<Shuttle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return; // never two requests at once
    inFlight.current = true;
    setLoading(true);
    try {
      setShuttle(await getShuttle());
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1 }}>
          Shuttle status
        </Typography>
        <Button startIcon={<RefreshIcon />} onClick={load} disabled={loading} data-testid="shuttle-refresh">
          Refresh
        </Button>
      </Box>
      <Typography color="text.secondary">
        The shuttle moves pallets between the transfer point A1 and the storage locations. These values are stored
        in the database; this page is read-only.
      </Typography>

      {error && (
        <Alert
          severity="error"
          data-testid="shuttle-error"
          action={
            <Button color="inherit" size="small" onClick={load}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      {loading && !shuttle && <CircularProgress aria-label="Loading shuttle status" />}
      {shuttle && <ShuttleCard shuttle={shuttle} />}
    </Box>
  );
}
