import AddBoxIcon from "@mui/icons-material/AddBox";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useEffect, useRef, useState } from "react";
import type { OperationResult } from "../../api/types";
import { useCurrentUser } from "../../auth/AuthContext";
import { canOperateStock } from "../../auth/roles";
import { useNotify } from "../../components/Notifier";
import { formatClock } from "../../format";
import LoadPalletDialog from "./LoadPalletDialog";
import MapLegend from "./MapLegend";
import PalletDetailsPanel from "../../components/PalletDetailsPanel";
import UnloadConfirmDialog, { type UnloadTarget } from "./UnloadConfirmDialog";
import WarehouseMap from "./WarehouseMap";
import { getLocations } from "../../api/endpoints";
import { MAP_POLL_INTERVAL_MS } from "../../config";
import { usePolling } from "../../hooks/usePolling";

interface Selection {
  code: string;
  palletId: number | null; // what was in the cell when it was selected
}

export default function MapPage() {
  const user = useCurrentUser();
  const canOperate = canOperateStock(user);
  const notify = useNotify();
  // Poll the map every 3 s (brief: other sessions' changes visible within 5 s).
  const { data: locations, error, lastUpdated, refresh } = usePolling(getLocations, MAP_POLL_INTERVAL_MS);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [loadDialog, setLoadDialog] = useState<{ open: boolean; location: string | null }>({
    open: false,
    location: null,
  });
  const [unloadTarget, setUnloadTarget] = useState<UnloadTarget | null>(null);
  const [highlightCode, setHighlightCode] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(highlightTimer.current), []);

  if (!locations) {
    // First load: nothing to show yet. Polling keeps retrying in the background.
    return error ? (
      <Alert severity="warning" data-testid="map-error">
        {error.message}
      </Alert>
    ) : (
      <Box sx={{ display: "grid", placeItems: "center", py: 8 }}>
        <CircularProgress aria-label="Loading the warehouse map" />
      </Box>
    );
  }

  const storage = locations.filter((location) => !location.is_transfer_point);
  const occupied = storage.filter((location) => location.state === "occupied").length;
  const freeCodes = storage.filter((location) => location.state === "free").map((location) => location.code);
  const selected = selection ? locations.find((location) => location.code === selection.code) : undefined;

  function select(code: string) {
    const location = locations?.find((item) => item.code === code);
    setSelection({ code, palletId: location?.pallet?.id ?? null });
  }

  /** Briefly pulse the cell the user just changed. */
  function flash(code: string) {
    clearTimeout(highlightTimer.current);
    setHighlightCode(code);
    highlightTimer.current = setTimeout(() => setHighlightCode(null), 2600);
  }

  function handleLoaded({ pallet, location }: OperationResult) {
    setLoadDialog({ open: false, location: null });
    setSelection(null);
    notify(`Pallet ${pallet.pallet_number} loaded to ${location.code}`);
    void refresh();
    flash(location.code);
  }

  function handleUnloaded({ pallet, location }: OperationResult) {
    setUnloadTarget(null);
    setSelection(null);
    notify(`Pallet ${pallet.pallet_number} unloaded from ${location.code} — returned to A1 and left stock`);
    void refresh();
    flash(location.code);
  }

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2 }}>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1 }}>
          Warehouse map
        </Typography>
        {canOperate && (
          <Button
            variant="contained"
            startIcon={<AddBoxIcon />}
            onClick={() => setLoadDialog({ open: true, location: null })}
            disabled={freeCodes.length === 0}
            data-testid="load-button"
          >
            Load pallet
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="warning" data-testid="reconnecting-banner">
          {error.status === 0 ? "Connection problem" : error.message} — showing the last known state. Reconnecting…
        </Alert>
      )}

      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "minmax(0, 620px) 1fr" } }}>
        <WarehouseMap
          locations={locations}
          selectedCode={selection?.code ?? null}
          highlightCode={highlightCode}
          onSelect={select}
        />

        <Paper sx={{ p: 2, alignSelf: "start", display: "grid", gap: 2 }}>
          <Box aria-live="polite">
            <Typography>
              <strong data-testid="count-occupied">{occupied}</strong> occupied ·{" "}
              <strong data-testid="count-free">{storage.length - occupied}</strong> free
              <Typography component="span" color="text.secondary">
                {" "}
                of {storage.length} storage locations
              </Typography>
            </Typography>
            <Typography variant="body2" color="text.secondary" data-testid="last-updated">
              Last updated {lastUpdated ? formatClock(lastUpdated) : "–"}
            </Typography>
          </Box>
          <MapLegend />
        </Paper>
      </Box>

      <PalletDetailsPanel
        location={selected}
        selectedPalletId={selection?.palletId ?? null}
        canOperate={canOperate}
        onClose={() => setSelection(null)}
        onShowCurrent={() => selection && select(selection.code)}
        onLoadHere={(code) => setLoadDialog({ open: true, location: code })}
        onUnload={(code, pallet) => setUnloadTarget({ code, pallet })}
      />

      {canOperate && (
        <>
          <LoadPalletDialog
            open={loadDialog.open}
            initialLocation={loadDialog.location}
            freeCodes={freeCodes}
            onClose={() => setLoadDialog({ open: false, location: null })}
            onLoaded={handleLoaded}
            onConflict={() => void refresh()}
          />
          <UnloadConfirmDialog
            target={unloadTarget}
            onClose={() => setUnloadTarget(null)}
            onUnloaded={handleUnloaded}
            onConflict={() => void refresh()}
          />
        </>
      )}
    </Box>
  );
}
