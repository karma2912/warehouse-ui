import RefreshIcon from "@mui/icons-material/Refresh";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useState, type ReactNode } from "react";
import { getDashboard } from "../../api/endpoints";
import type { Dashboard, WarehouseLocation } from "../../api/types";
import PalletDetailsPanel from "../../components/PalletDetailsPanel";
import { SLOW_POLL_INTERVAL_MS } from "../../config";
import { formatClock } from "../../format";
import { usePolling } from "../../hooks/usePolling";
import HistoryExplanation from "./HistoryExplanation";
import HistoryTable from "./HistoryTable";
import OccupancyChart from "./OccupancyChart";
import PalletsInStock from "./PalletsInStock";
import RecentMovements from "./RecentMovements";
import SummaryCards from "./SummaryCards";

interface Selection {
  code: string;
  palletId: number;
}

function Section({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  return (
    <Paper component="section" sx={{ p: { xs: 2, sm: 3 } }} data-testid={testId}>
      <Typography variant="h6" component="h2" gutterBottom>
        {title}
      </Typography>
      {children}
    </Paper>
  );
}

/**
 * The details panel expects a map cell. Build it from the dashboard's in-stock list:
 * if the selected pallet has left the cell, the panel shows its "no longer here" notice.
 */
function cellFor(data: Dashboard, code: string): WarehouseLocation {
  const pallet = data.pallets_in_stock.find((item) => item.location === code) ?? null;
  return {
    code,
    row: Number(code.slice(1)),
    column: code[0],
    is_transfer_point: false,
    state: pallet ? "occupied" : "free",
    pallet,
  };
}

/** Auditor dashboard (auditor + admin). Read-only; refreshes every 10 s while visible. */
export default function DashboardPage() {
  const { data, error, lastUpdated, refresh } = usePolling(getDashboard, SLOW_POLL_INTERVAL_MS);
  const [selection, setSelection] = useState<Selection | null>(null);

  if (!data) {
    return error ? (
      <Alert
        severity="error"
        data-testid="dashboard-error"
        action={
          <Button color="inherit" size="small" onClick={refresh}>
            Try again
          </Button>
        }
      >
        {error.message}
      </Alert>
    ) : (
      <Box sx={{ display: "grid", placeItems: "center", py: 8 }}>
        <CircularProgress aria-label="Loading the dashboard" />
      </Box>
    );
  }

  const capacity = data.totals.storage_locations;

  return (
    <Box sx={{ display: "grid", gap: 3 }} data-testid="dashboard-page">
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2 }}>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h5" component="h1">
            Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary" data-testid="dashboard-updated">
            Last updated {lastUpdated ? formatClock(lastUpdated) : "–"} · refreshes every 10 seconds
          </Typography>
        </Box>
        <Button startIcon={<RefreshIcon />} onClick={refresh} data-testid="dashboard-refresh">
          Refresh
        </Button>
      </Box>

      {error && (
        <Alert severity="warning" data-testid="dashboard-stale">
          {error.status === 0 ? "Connection problem" : error.message} — showing the last loaded numbers. Retrying…
        </Alert>
      )}

      <SummaryCards totals={data.totals} />

      <Section title="Occupancy over the last 7 days" testId="history-section">
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "3fr 2fr" } }}>
          <Box sx={{ display: "grid", gap: 2, minWidth: 0 }}>
            <OccupancyChart history={data.history} capacity={capacity} />
            <HistoryTable history={data.history} />
          </Box>
          <HistoryExplanation definition={data.definition} capacity={capacity} />
        </Box>
      </Section>

      <Section title="Pallets in stock" testId="stock-section">
        <PalletsInStock
          pallets={data.pallets_in_stock}
          onSelect={(pallet) => pallet.location && setSelection({ code: pallet.location, palletId: pallet.id })}
        />
      </Section>

      <Section title="Recent movements" testId="movements-section">
        <RecentMovements movements={data.recent_movements} />
      </Section>

      {/* Same panel as the map, without stock actions: the dashboard is for inspection. */}
      <PalletDetailsPanel
        location={selection ? cellFor(data, selection.code) : undefined}
        selectedPalletId={selection?.palletId ?? null}
        canOperate={false}
        onClose={() => setSelection(null)}
        onShowCurrent={() => setSelection(null)}
      />
    </Box>
  );
}
