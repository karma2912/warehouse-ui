import MoveToInboxIcon from "@mui/icons-material/MoveToInbox";
import OutboxIcon from "@mui/icons-material/Outbox";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import type { Movement } from "../../api/types";
import { formatDateTime } from "../../format";

/** "Load" / "Unload" with an icon, so the type isn't shown by colour alone. */
export function MovementChip({ type }: { type: Movement["type"] }) {
  return type === "load" ? (
    <Chip size="small" icon={<MoveToInboxIcon />} label="Load" color="primary" variant="outlined" />
  ) : (
    <Chip size="small" icon={<OutboxIcon />} label="Unload" variant="outlined" />
  );
}

/** The latest loads/unloads (newest first): a table on desktop, a list on phones. */
export default function RecentMovements({ movements }: { movements: Movement[] }) {
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"));

  if (movements.length === 0) {
    return <Typography data-testid="movements-empty">No movements yet.</Typography>;
  }

  if (isPhone) {
    return (
      <List disablePadding data-testid="recent-movements">
        {movements.map((movement) => (
          <ListItem key={movement.id} divider disableGutters data-testid="movement-item" sx={{ display: "block" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
              <MovementChip type={movement.type} />
              <Typography sx={{ fontWeight: 600 }}>{movement.location}</Typography>
              <Typography sx={{ ml: "auto" }} variant="body2" color="text.secondary">
                {movement.user}
              </Typography>
            </Box>
            <Typography variant="body2">{movement.pallet_number}</Typography>
            <Typography variant="body2" color="text.secondary">
              {formatDateTime(movement.created_at)}
            </Typography>
          </ListItem>
        ))}
      </List>
    );
  }

  return (
    <TableContainer>
      <Table size="small" aria-label="Recent movements" data-testid="recent-movements">
        <TableHead>
          <TableRow>
            <TableCell>Time</TableCell>
            <TableCell>Type</TableCell>
            <TableCell>Pallet</TableCell>
            <TableCell>Location</TableCell>
            <TableCell>User</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {movements.map((movement) => (
            <TableRow key={movement.id} data-testid="movement-item">
              <TableCell>{formatDateTime(movement.created_at)}</TableCell>
              <TableCell>
                <MovementChip type={movement.type} />
              </TableCell>
              <TableCell>{movement.pallet_number}</TableCell>
              <TableCell>{movement.location}</TableCell>
              <TableCell>{movement.user}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
