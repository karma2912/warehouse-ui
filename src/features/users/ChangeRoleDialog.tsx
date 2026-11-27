import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { errorMessage } from "../../api/client";
import { updateUser } from "../../api/endpoints";
import type { AdminUser, Role } from "../../api/types";
import { ROLE_LABELS } from "../../auth/roles";
import { useSubmitting } from "../../hooks/useSubmitting";
import { ROLE_OPTIONS } from "./userRules";

interface Props {
  target: AdminUser | null; // null = closed
  onClose: () => void;
  onChanged: (user: AdminUser) => void;
}

export default function ChangeRoleDialog({ target, onClose, onChanged }: Props) {
  const { submitting, run } = useSubmitting();
  const [role, setRole] = useState<Role>("technician");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) setRole(target.role);
    setError(null);
  }, [target]);

  const confirm = () =>
    run(async () => {
      if (!target) return;
      try {
        onChanged(await updateUser(target.id, { role }));
      } catch (err) {
        setError(errorMessage(err)); // e.g. "At least one active admin must remain."
      }
    });

  return (
    <Dialog
      open={!!target}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      slotProps={{ paper: { "data-testid": "role-dialog" } as object }}
    >
      <DialogTitle>Change role</DialogTitle>
      {target && (
        <DialogContent>
          <Typography sx={{ mb: 1 }}>
            <strong>{target.username}</strong> is currently {ROLE_LABELS[target.role].toLowerCase()}. The new role
            applies to their very next request.
          </Typography>
          <TextField
            select
            label="New role"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            disabled={submitting}
            fullWidth
            margin="dense"
            slotProps={{ select: { native: true }, htmlInput: { "data-testid": "role-select" } }}
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </TextField>
          {error && (
            <Alert severity="error" sx={{ mt: 1 }} data-testid="role-error">
              {error}
            </Alert>
          )}
        </DialogContent>
      )}
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={confirm}
          disabled={submitting || role === target?.role}
          data-testid="role-confirm"
        >
          {submitting ? "Saving…" : "Change role"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
