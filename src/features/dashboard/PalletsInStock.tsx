import SearchIcon from "@mui/icons-material/Search";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import InputAdornment from "@mui/material/InputAdornment";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TableSortLabel from "@mui/material/TableSortLabel";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useState, type KeyboardEvent } from "react";
import type { DashboardPallet } from "../../api/types";
import { formatDateTime } from "../../format";

type SortKey = "location" | "days";
type Direction = "asc" | "desc";

/** "B2" -> sort by row (2) first, then column (B): the same order as the map. */
function compareLocations(a: string | null, b: string | null): number {
  const rowA = Number(a?.slice(1) ?? 0);
  const rowB = Number(b?.slice(1) ?? 0);
  return rowA - rowB || (a ?? "").localeCompare(b ?? "");
}

function sortPallets(pallets: DashboardPallet[], key: SortKey, direction: Direction) {
  const sign = direction === "asc" ? 1 : -1;
  return [...pallets].sort((a, b) => {
    const byKey = key === "days" ? a.days_in_stock - b.days_in_stock : compareLocations(a.location, b.location);
    return sign * byKey || compareLocations(a.location, b.location);
  });
}

function matches(pallet: DashboardPallet, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [pallet.pallet_number, pallet.barcode, pallet.product_name, pallet.location ?? ""].some((value) =>
    value.toLowerCase().includes(q),
  );
}

const daysText = (days: number) => (days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"}`);

interface Props {
  pallets: DashboardPallet[];
  onSelect: (pallet: DashboardPallet) => void;
}

/** Inspection list of all pallets in stock: search + sort; a table on desktop, cards on phones. */
export default function PalletsInStock({ pallets, onSelect }: Props) {
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"));
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("location");
  const [direction, setDirection] = useState<Direction>("asc");

  const visible = sortPallets(
    pallets.filter((pallet) => matches(pallet, query)),
    sortKey,
    direction,
  );

  function sortBy(key: SortKey) {
    if (key === sortKey) setDirection(direction === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setDirection(key === "days" ? "desc" : "asc"); // longest in stock first is the useful default
    }
  }

  const openOnKey = (pallet: DashboardPallet) => (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(pallet);
    }
  };

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
        <TextField
          size="small"
          label="Search pallets"
          placeholder="Pallet, barcode, product or location"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          sx={{ flex: "1 1 260px" }}
          slotProps={{
            input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> },
            htmlInput: { "data-testid": "pallet-search" },
          }}
        />
        {isPhone && (
          <TextField
            select
            size="small"
            label="Sort by"
            value={`${sortKey}-${direction}`}
            onChange={(event) => {
              const [key, dir] = event.target.value.split("-") as [SortKey, Direction];
              setSortKey(key);
              setDirection(dir);
            }}
            slotProps={{ select: { native: true }, htmlInput: { "data-testid": "pallet-sort" } }}
            sx={{ flex: "1 1 160px" }}
          >
            <option value="location-asc">Location (A1 → E5)</option>
            <option value="days-desc">Longest in stock</option>
            <option value="days-asc">Newest first</option>
          </TextField>
        )}
      </Box>

      <Typography variant="body2" color="text.secondary" data-testid="pallet-count">
        Showing {visible.length} of {pallets.length} pallets in stock
      </Typography>

      {pallets.length === 0 ? (
        <Typography data-testid="pallets-empty">No pallets are in stock.</Typography>
      ) : visible.length === 0 ? (
        <Typography data-testid="pallets-no-match">No pallets match “{query.trim()}”.</Typography>
      ) : isPhone ? (
        <Box sx={{ display: "grid", gap: 1 }}>
          {visible.map((pallet) => (
            <Card key={pallet.id} variant="outlined" data-testid="stock-item" data-pallet={pallet.pallet_number}>
              <CardActionArea onClick={() => onSelect(pallet)} sx={{ p: 1.5 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                  <Typography sx={{ fontWeight: 700 }}>{pallet.location}</Typography>
                  <Typography variant="body2">{daysText(pallet.days_in_stock)} in stock</Typography>
                </Box>
                <Typography>{pallet.pallet_number}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {pallet.product_name} · qty {pallet.quantity}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Loaded {formatDateTime(pallet.loaded_at)}
                </Typography>
              </CardActionArea>
            </Card>
          ))}
        </Box>
      ) : (
        <TableContainer>
          <Table size="small" aria-label="Pallets in stock">
            <TableHead>
              <TableRow>
                <TableCell sortDirection={sortKey === "location" ? direction : false}>
                  <TableSortLabel
                    active={sortKey === "location"}
                    direction={sortKey === "location" ? direction : "asc"}
                    onClick={() => sortBy("location")}
                    data-testid="sort-location"
                  >
                    Location
                  </TableSortLabel>
                </TableCell>
                <TableCell>Pallet</TableCell>
                <TableCell>Product</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell>Loaded at</TableCell>
                <TableCell sortDirection={sortKey === "days" ? direction : false}>
                  <TableSortLabel
                    active={sortKey === "days"}
                    direction={sortKey === "days" ? direction : "desc"}
                    onClick={() => sortBy("days")}
                    data-testid="sort-days"
                  >
                    Days in stock
                  </TableSortLabel>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((pallet) => (
                <TableRow
                  key={pallet.id}
                  hover
                  tabIndex={0}
                  role="button"
                  aria-label={`Show details of pallet ${pallet.pallet_number} in ${pallet.location}`}
                  onClick={() => onSelect(pallet)}
                  onKeyDown={openOnKey(pallet)}
                  sx={{ cursor: "pointer" }}
                  data-testid="stock-item"
                  data-pallet={pallet.pallet_number}
                >
                  <TableCell sx={{ fontWeight: 700 }}>{pallet.location}</TableCell>
                  <TableCell>{pallet.pallet_number}</TableCell>
                  <TableCell>{pallet.product_name}</TableCell>
                  <TableCell align="right">{pallet.quantity}</TableCell>
                  <TableCell>{formatDateTime(pallet.loaded_at)}</TableCell>
                  <TableCell data-testid="stock-days">{daysText(pallet.days_in_stock)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
