import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { setUserPassword } from "../../api/endpoints";
import type { AdminUser } from "../../api/types";
import { useSubmitting } from "../../hooks/useSubmitting";
import PasswordFields from "./PasswordFields";
import { passwordErrors, type PasswordErrors } from "./userRules";

interface Props {
  target: AdminUser | null; // null = closed
  isSelf: boolean;
  onClose: () => void;
  onReset: (user: AdminUser) => void;
}

export default function ResetPasswordDialog({ target, isSelf, onClose, onReset }: Props) {
  const { submitting, run } = useSubmitting();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setPassword("");
    setConfirm("");
    setErrors({});
    setFormError(null);
  }, [target]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = passwordErrors(password, confirm);
    setErrors(found);
    setFormError(null);
    if (!target || found.password || found.confirm) return;

    void run(async () => {
      try {
        await setUserPassword(target.id, password);
        onReset(target);
      } catch (err) {
        if (err instanceof ApiError && err.errors.password) {
          setErrors({ password: err.errors.password.join(" ") }); // Django's password rules
        } else {
          setFormError(errorMessage(err));
        }
      }
    });
  }

  return (
    <Dialog
      open={!!target}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      slotProps={{ paper: { component: "form", onSubmit: handleSubmit, noValidate: true, "data-testid": "password-dialog" } as object }}
    >
      <DialogTitle>Reset password</DialogTitle>
      {target && (
        <DialogContent>
          <Typography sx={{ mb: 1 }}>
            {isSelf ? (
              "You will be logged out everywhere and must sign in again with the new password."
            ) : (
              <>
                <strong>{target.username}</strong> will be logged out everywhere and must sign in with the new
                password.
              </>
            )}
          </Typography>
          {formError && (
            <Alert severity="error" sx={{ mb: 1 }} data-testid="password-error">
              {formError}
            </Alert>
          )}
          <PasswordFields
            label="New password"
            password={password}
            confirm={confirm}
            onPassword={setPassword}
            onConfirm={setConfirm}
            errors={errors}
            disabled={submitting}
          />
        </DialogContent>
      )}
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={submitting} data-testid="password-submit">
          {submitting ? "Saving…" : "Set password"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
