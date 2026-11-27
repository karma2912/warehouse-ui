import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { useEffect, useState } from "react";
import { errorMessage } from "../../api/client";
import { updateUser } from "../../api/endpoints";
import type { AdminUser } from "../../api/types";
import { useSubmitting } from "../../hooks/useSubmitting";

interface Props {
  target: AdminUser | null; // null = closed; removes access if active, restores it otherwise
  onClose: () => void;
  onChanged: (user: AdminUser) => void;
}

/** Remove or restore a user's access. Users are never deleted, so history keeps their name. */
export default function AccessDialog({ target, onClose, onChanged }: Props) {
  const { submitting, run } = useSubmitting();
  const [error, setError] = useState<string | null>(null);
  const removing = target?.is_active ?? true;

  useEffect(() => setError(null), [target]);

  const confirm = () =>
    run(async () => {
      if (!target) return;
      try {
        onChanged(await updateUser(target.id, { is_active: !target.is_active }));
      } catch (err) {
        setError(errorMessage(err)); // e.g. own account or last active admin
      }
    });

  return (
    <Dialog
      open={!!target}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      slotProps={{ paper: { "data-testid": "access-dialog" } as object }}
    >
      <DialogTitle>{removing ? "Remove access" : "Restore access"}</DialogTitle>
      {target && (
        <DialogContent>
          <DialogContentText>
            {removing ? (
              <>
                Remove access for <strong>{target.username}</strong>? They&apos;ll be logged out everywhere
                immediately. Their name stays on past pallets and movements.
              </>
            ) : (
              <>
                Restore access for <strong>{target.username}</strong>? They can log in again with their current
                password (reset it first if they don&apos;t know it).
              </>
            )}
          </DialogContentText>
          {error && (
            <Alert severity="error" sx={{ mt: 2 }} data-testid="access-error">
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
          color={removing ? "error" : "primary"}
          onClick={confirm}
          disabled={submitting}
          data-testid="access-confirm"
        >
          {submitting ? "Saving…" : removing ? "Remove access" : "Restore access"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
