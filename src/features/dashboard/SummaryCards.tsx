import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import type { Dashboard } from "../../api/types";
import { cellColors } from "../../theme";

function Card(props: { label: string; value: string | number; testId: string; accent?: string }) {
  return (
    <Paper sx={{ p: 2, borderTop: 4, borderColor: props.accent ?? "primary.main" }}>
      <Typography variant="body2" color="text.secondary">
        {props.label}
      </Typography>
      <Typography variant="h4" component="p" sx={{ fontWeight: 600 }} data-testid={props.testId}>
        {props.value}
      </Typography>
    </Paper>
  );
}

export default function SummaryCards({ totals }: { totals: Dashboard["totals"] }) {
  const percent = totals.storage_locations ? Math.round((totals.occupied / totals.storage_locations) * 100) : 0;
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
      <Card label="Storage locations" value={totals.storage_locations} testId="summary-storage" />
      <Card label="Occupied" value={totals.occupied} testId="summary-occupied" accent={cellColors.occupied} />
      <Card label="Free" value={totals.free} testId="summary-free" accent={cellColors.free} />
      <Card label="Occupancy" value={`${percent}%`} testId="summary-occupancy" />
    </Box>
  );
}
