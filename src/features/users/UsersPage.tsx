import PersonAddIcon from "@mui/icons-material/PersonAdd";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { getUsers } from "../../api/endpoints";
import type { AdminUser, Role } from "../../api/types";
import { useAuth, useCurrentUser } from "../../auth/AuthContext";
import { ROLE_LABELS } from "../../auth/roles";
import { useNotify } from "../../components/Notifier";
import { usePolling } from "../../hooks/usePolling";
import AccessDialog from "./AccessDialog";
import ChangeRoleDialog from "./ChangeRoleDialog";
import CreateUserDialog from "./CreateUserDialog";
import ResetPasswordDialog from "./ResetPasswordDialog";
import UserList, { type UserAction } from "./UserList";

type StatusFilter = "all" | "active" | "removed";

/** User administration (admin only). Loads once; refreshed after every change. */
export default function UsersPage() {
  const me = useCurrentUser();
  const { logout } = useAuth();
  const notify = useNotify();
  const { data: users, error, refresh } = usePolling(getUsers, null);
  const [roleFilter, setRoleFilter] = useState<Role | "all">("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [creating, setCreating] = useState(false);
  const [dialog, setDialog] = useState<{ action: UserAction; user: AdminUser } | null>(null);

  const target = (action: UserAction) => (dialog?.action === action ? dialog.user : null);
  const closeDialog = () => setDialog(null);
  const done = (message: string) => {
    setDialog(null);
    setCreating(false);
    notify(message);
    void refresh();
  };

  if (!users) {
    return error ? (
      <Alert severity="error" action={<Button color="inherit" onClick={refresh}>Try again</Button>}>
        {error.message}
      </Alert>
    ) : (
      <CircularProgress aria-label="Loading users" />
    );
  }

  const visible = users.filter(
    (user) =>
      (roleFilter === "all" || user.role === roleFilter) &&
      (statusFilter === "all" || user.is_active === (statusFilter === "active")),
  );

  return (
    <Box sx={{ display: "grid", gap: 2 }} data-testid="users-page">
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1 }}>
          Users
        </Typography>
        <Button
          variant="contained"
          startIcon={<PersonAddIcon />}
          onClick={() => setCreating(true)}
          data-testid="create-user-button"
        >
          Create user
        </Button>
      </Box>
      <Typography color="text.secondary">
        Users are never deleted: removing access logs them out and blocks logging in, but keeps their name on past
        pallets and movements.
      </Typography>
      {error && <Alert severity="warning">{error.message}</Alert>}

      <Paper sx={{ p: 2, display: "grid", gap: 2 }}>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <TextField
            select
            size="small"
            label="Role"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value as Role | "all")}
            slotProps={{ select: { native: true }, htmlInput: { "data-testid": "filter-role" } }}
            sx={{ minWidth: 160 }}
          >
            <option value="all">All roles</option>
            {(Object.keys(ROLE_LABELS) as Role[]).map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            slotProps={{ select: { native: true }, htmlInput: { "data-testid": "filter-status" } }}
            sx={{ minWidth: 160 }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="removed">Access removed</option>
          </TextField>
          <Typography variant="body2" color="text.secondary" sx={{ alignSelf: "center" }} data-testid="users-count">
            {visible.length} of {users.length} users
          </Typography>
        </Box>
        <UserList users={visible} allUsers={users} me={me} onAction={(action, user) => setDialog({ action, user })} />
      </Paper>

      <CreateUserDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(user) => done(`User ${user.username} created as ${ROLE_LABELS[user.role].toLowerCase()}.`)}
      />
      <ChangeRoleDialog
        target={target("role")}
        onClose={closeDialog}
        onChanged={(user) => done(`${user.username} is now ${ROLE_LABELS[user.role].toLowerCase()}.`)}
      />
      <ResetPasswordDialog
        target={target("password")}
        isSelf={dialog?.user.id === me.id}
        onClose={closeDialog}
        onReset={(user) =>
          user.id === me.id
            ? void logout("Your password was changed. Log in with the new password.") // server ended our session
            : done(`Password for ${user.username} reset. They must log in again.`)
        }
      />
      <AccessDialog
        target={target("access")}
        onClose={closeDialog}
        onChanged={(user) =>
          done(user.is_active ? `Access restored for ${user.username}.` : `Access removed for ${user.username}.`)
        }
      />
    </Box>
  );
}
