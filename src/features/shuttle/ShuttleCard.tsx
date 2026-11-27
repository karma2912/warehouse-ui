import BatteryAlertIcon from "@mui/icons-material/BatteryAlert";
import BatteryFullIcon from "@mui/icons-material/BatteryFull";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip, { type ChipProps } from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import type { Shuttle } from "../../api/types";
import { formatDateTime } from "../../format";

const STATUS: Record<Shuttle["status"], { label: string; color: ChipProps["color"] }> = {
  idle: { label: "Idle", color: "success" },
  busy: { label: "Busy", color: "warning" },
  charging: { label: "Charging", color: "info" },
  offline: { label: "Offline", color: "error" },
};

function batteryColor(percent: number): "success" | "warning" | "error" {
  if (percent < 20) return "error";
  if (percent < 50) return "warning";
  return "success";
}

/** Read-only view of the shuttle's stored values. */
export default function ShuttleCard({ shuttle }: { shuttle: Shuttle }) {
  const status = STATUS[shuttle.status] ?? { label: shuttle.status, color: "default" };
  const battery = shuttle.battery_percent;

  return (
    <Card data-testid="shuttle-card" sx={{ maxWidth: 480 }}>
      <CardContent sx={{ display: "grid", gap: 2.5 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="overline" color="text.secondary">
              Shuttle
            </Typography>
            <Typography variant="h4" component="p" data-testid="shuttle-identifier">
              {shuttle.identifier}
            </Typography>
          </Box>
          <Chip label={status.label} color={status.color} data-testid="shuttle-status" />
        </Box>

        <Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
            {battery < 20 ? <BatteryAlertIcon color="error" aria-hidden /> : <BatteryFullIcon aria-hidden />}
            <Typography sx={{ flexGrow: 1 }}>Battery</Typography>
            <Typography sx={{ fontWeight: 700 }} data-testid="shuttle-battery">
              {battery}%
            </Typography>
          </Box>
          <LinearProgress
            variant="determinate"
            value={battery}
            color={batteryColor(battery)}
            aria-label={`Battery ${battery} percent`}
            sx={{ height: 10, borderRadius: 5 }}
          />
        </Box>

        <Typography variant="body2" color="text.secondary" data-testid="shuttle-updated">
          Last updated {formatDateTime(shuttle.updated_at)}
        </Typography>
      </CardContent>
    </Card>
  );
}
