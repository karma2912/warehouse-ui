import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { useCurrentUser } from "../../auth/AuthContext";
import { canOperateStock } from "../../auth/roles";
import { formatClock } from "../../format";
import MapLegend from "./MapLegend";
import PalletDetailsPanel from "./PalletDetailsPanel";
import WarehouseMap from "./WarehouseMap";
import { useLocations } from "./useLocations";

interface Selection {
  code: string;
  palletId: number | null; // what was in the cell when it was selected
}

export default function MapPage() {
  const user = useCurrentUser();
  const canOperate = canOperateStock(user);
  const { locations, error, lastUpdated } = useLocations();
  const [selection, setSelection] = useState<Selection | null>(null);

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
  const selected = selection ? locations.find((location) => location.code === selection.code) : undefined;

  function select(code: string) {
    const location = locations?.find((item) => item.code === code);
    setSelection({ code, palletId: location?.pallet?.id ?? null });
  }

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2 }}>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1 }}>
          Warehouse map
        </Typography>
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
          highlightCode={null}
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
      />
    </Box>
  );
}
