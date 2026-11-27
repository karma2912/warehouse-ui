import Box from "@mui/material/Box";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { HistoryPoint } from "../../api/types";
import { cellColors } from "../../theme";
import { dayLabel } from "./dayLabels";

interface Props {
  history: HistoryPoint[]; // oldest first, last = today
  capacity: number;
}

interface TickProps {
  x?: number;
  y?: number;
  payload?: { value: string; index: number };
}

/**
 * Stacked bars: each bar is the whole warehouse (24 locations) split into occupied
 * (red, bottom) and free (green, top). Colour is backed up by the legend, the
 * tooltip and the table under the chart.
 */
export default function OccupancyChart({ history, capacity }: Props) {
  const lastIndex = history.length - 1;
  const labelFor = (date: string) => dayLabel(date, history[lastIndex]?.date === date);

  // Two-line tick ("Sat" / "22", "Today" / "(live)") so 7 days fit on a 360 px phone.
  const DayTick = ({ x = 0, y = 0, payload }: TickProps) => {
    if (!payload) return null;
    const label = labelFor(payload.value);
    return (
      <text x={x} y={y + 12} textAnchor="middle" fontSize={11} fill="#555">
        <tspan x={x} fontWeight={payload.value === history[lastIndex]?.date ? 700 : 400}>
          {label.short}
        </tspan>
        <tspan x={x} dy={13}>
          {label.detail}
        </tspan>
      </text>
    );
  };

  return (
    <Box
      role="img"
      aria-label="Bar chart of occupied and free storage locations for the last 7 days. The same numbers are in the table below."
      data-testid="occupancy-chart"
      sx={{ width: "100%", height: 280 }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={history} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tick={<DayTick />} interval={0} height={36} tickLine={false} />
          <YAxis domain={[0, capacity]} allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip labelFormatter={(date) => labelFor(String(date)).full} />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          <Bar dataKey="occupied" name="Occupied" stackId="day" fill={cellColors.occupied} isAnimationActive={false} />
          <Bar dataKey="free" name="Free" stackId="day" fill={cellColors.free} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
}
