import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import type { HistoryPoint } from "../../api/types";
import { dayLabel } from "./dayLabels";

/** The chart's numbers as text, for anyone who can't (or prefers not to) read the chart. */
export default function HistoryTable({ history }: { history: HistoryPoint[] }) {
  const lastIndex = history.length - 1;
  return (
    <Table size="small" aria-label="Occupancy per day" data-testid="history-table">
      <TableHead>
        <TableRow>
          <TableCell>Day</TableCell>
          <TableCell align="right">Occupied</TableCell>
          <TableCell align="right">Free</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {history.map((point, index) => (
          <TableRow key={point.date} data-testid="history-row" data-date={point.date}>
            <TableCell sx={{ fontWeight: index === lastIndex ? 700 : 400 }}>
              {dayLabel(point.date, index === lastIndex).full}
            </TableCell>
            <TableCell align="right">{point.occupied}</TableCell>
            <TableCell align="right">{point.free}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
