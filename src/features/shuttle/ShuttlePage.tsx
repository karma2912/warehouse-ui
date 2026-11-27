import RefreshIcon from "@mui/icons-material/Refresh";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import { getShuttle } from "../../api/endpoints";
import { SLOW_POLL_INTERVAL_MS } from "../../config";
import { usePolling } from "../../hooks/usePolling";
import ShuttleCard from "./ShuttleCard";

/**
 * Shuttle status page (all roles, read-only). Loads on open, then quietly re-reads
 * every 10 s while visible (which also retries after a network error).
 */
export default function ShuttlePage() {
  const { data: shuttle, error, refresh } = usePolling(getShuttle, SLOW_POLL_INTERVAL_MS);
  const loading = !shuttle && !error;

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1 }}>
          Shuttle status
        </Typography>
        <Button startIcon={<RefreshIcon />} onClick={refresh} data-testid="shuttle-refresh">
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
            <Button color="inherit" size="small" onClick={refresh}>
              Try again
            </Button>
          }
        >
          {error.message}
        </Alert>
      )}
      {loading && <CircularProgress aria-label="Loading shuttle status" />}
      {shuttle && <ShuttleCard shuttle={shuttle} />}
    </Box>
  );
}
