import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Fragment } from "react";
import type { WarehouseLocation } from "../../api/types";
import MapCell from "./MapCell";

const COLUMNS = ["A", "B", "C", "D", "E"];
const ROWS = [1, 2, 3, 4, 5];

interface Props {
  locations: WarehouseLocation[];
  selectedCode: string | null;
  highlightCode: string | null;
  onSelect: (code: string) => void;
}

function Header({ children }: { children: string | number }) {
  return (
    <Typography
      aria-hidden // every cell's aria-label already contains its code
      sx={{ display: "grid", placeItems: "center", fontWeight: 700, color: "text.secondary" }}
    >
      {children}
    </Typography>
  );
}

/**
 * The 5x5 floor plan: columns A-E left to right, rows 1-5 top to bottom, so the
 * transfer point A1 is the top-left corner.
 */
export default function WarehouseMap({ locations, selectedCode, highlightCode, onSelect }: Props) {
  const byCode = new Map(locations.map((location) => [location.code, location]));

  return (
    <Box
      data-testid="warehouse-map"
      sx={{
        display: "grid",
        gridTemplateColumns: "1.5rem repeat(5, minmax(0, 1fr))",
        gap: { xs: 0.75, sm: 1 },
        width: "100%",
        maxWidth: 620,
      }}
    >
      <span />
      {COLUMNS.map((column) => (
        <Header key={column}>{column}</Header>
      ))}
      {ROWS.map((row) => (
        <Fragment key={row}>
          <Header>{row}</Header>
          {COLUMNS.map((column) => {
            const location = byCode.get(`${column}${row}`);
            return location ? (
              <MapCell
                key={location.code}
                location={location}
                selected={location.code === selectedCode}
                highlighted={location.code === highlightCode}
                onSelect={onSelect}
              />
            ) : (
              <span key={`${column}${row}`} />
            );
          })}
        </Fragment>
      ))}
    </Box>
  );
}
