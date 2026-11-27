import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import type { AdminUser, User } from "../../api/types";
import { ROLE_LABELS } from "../../auth/roles";
import { protectedReason } from "./userRules";

export type UserAction = "role" | "password" | "access";

interface Props {
  users: AdminUser[]; // after filtering
  allUsers: AdminUser[]; // to count active admins
  me: User;
  onAction: (action: UserAction, user: AdminUser) => void;
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });

function StatusChip({ active }: { active: boolean }) {
  return active ? (
    <Chip size="small" label="Active" color="success" variant="outlined" />
  ) : (
    <Chip size="small" label="Access removed" color="default" />
  );
}

/** A button that may be disabled with an explanation (a disabled button can't show a tooltip itself). */
function ActionButton(props: { label: string; reason: string | null; onClick: () => void; testId: string; danger?: boolean }) {
  const button = (
    <Button
      size="small"
      variant="outlined"
      color={props.danger ? "error" : "primary"}
      disabled={!!props.reason}
      onClick={props.onClick}
      data-testid={props.testId}
    >
      {props.label}
    </Button>
  );
  return props.reason ? (
    <Tooltip title={props.reason}>
      <span>{button}</span>
    </Tooltip>
  ) : (
    button
  );
}

function Actions({ user, reason, onAction }: { user: AdminUser; reason: string | null; onAction: Props["onAction"] }) {
  return (
    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
      <ActionButton label="Change role" reason={reason} onClick={() => onAction("role", user)} testId="action-role" />
      <ActionButton label="Reset password" reason={null} onClick={() => onAction("password", user)} testId="action-password" />
      <ActionButton
        label={user.is_active ? "Remove access" : "Restore access"}
        reason={user.is_active ? reason : null}
        onClick={() => onAction("access", user)}
        testId="action-access"
        danger={user.is_active}
      />
    </Box>
  );
}

export default function UserList({ users, allUsers, me, onAction }: Props) {
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("md"));

  if (users.length === 0) return <Typography data-testid="users-empty">No users match these filters.</Typography>;

  const name = (user: AdminUser) => (
    <>
      <strong>{user.username}</strong>
      {user.id === me.id && <Typography component="span" color="text.secondary"> (you)</Typography>}
    </>
  );

  if (isPhone) {
    return (
      <Box sx={{ display: "grid", gap: 1.5 }}>
        {users.map((user) => (
          <Card key={user.id} variant="outlined" data-testid="user-row" data-username={user.username}>
            <CardContent sx={{ display: "grid", gap: 1 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                <Typography sx={{ flexGrow: 1 }}>{name(user)}</Typography>
                <Chip size="small" label={ROLE_LABELS[user.role]} />
                <StatusChip active={user.is_active} />
              </Box>
              <Typography variant="body2" color="text.secondary">
                Created {formatDate(user.date_joined)}
              </Typography>
              <Actions user={user} reason={protectedReason(user, me, allUsers)} onAction={onAction} />
            </CardContent>
          </Card>
        ))}
      </Box>
    );
  }

  return (
    <TableContainer>
      <Table size="small" aria-label="Users" data-testid="users-table">
        <TableHead>
          <TableRow>
            <TableCell>Username</TableCell>
            <TableCell>Role</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Created</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id} data-testid="user-row" data-username={user.username}>
              <TableCell>{name(user)}</TableCell>
              <TableCell data-testid="user-role-cell">{ROLE_LABELS[user.role]}</TableCell>
              <TableCell data-testid="user-status-cell">
                <StatusChip active={user.is_active} />
              </TableCell>
              <TableCell>{formatDate(user.date_joined)}</TableCell>
              <TableCell>
                <Actions user={user} reason={protectedReason(user, me, allUsers)} onAction={onAction} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
