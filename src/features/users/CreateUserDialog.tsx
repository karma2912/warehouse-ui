import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { createUser } from "../../api/endpoints";
import type { AdminUser, Role } from "../../api/types";
import { useSubmitting } from "../../hooks/useSubmitting";
import PasswordFields from "./PasswordFields";
import { ROLE_OPTIONS, passwordErrors, usernameError } from "./userRules";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (user: AdminUser) => void;
}

interface Errors {
  username?: string;
  role?: string;
  password?: string;
  confirm?: string;
}

export default function CreateUserDialog({ open, onClose, onCreated }: Props) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const { submitting, run } = useSubmitting();
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<Role>("technician");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setUsername("");
    setRole("technician");
    setPassword("");
    setConfirm("");
    setErrors({});
    setFormError(null);
  }, [open]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = { username: usernameError(username), ...passwordErrors(password, confirm) };
    setErrors(found);
    setFormError(null);
    if (Object.values(found).some(Boolean)) return;

    void run(async () => {
      try {
        onCreated(await createUser({ username: username.trim(), password, role }));
      } catch (err) {
        if (err instanceof ApiError && Object.keys(err.errors).length > 0) {
          // e.g. duplicate username, or Django's password rules (can be several messages)
          setErrors({
            username: err.errors.username?.join(" "),
            role: err.errors.role?.join(" "),
            password: err.errors.password?.join(" "),
          });
          setFormError("Please correct the highlighted fields.");
        } else {
          setFormError(errorMessage(err));
        }
      }
    });
  }

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="xs"
      slotProps={{ paper: { component: "form", onSubmit: handleSubmit, noValidate: true, "data-testid": "create-user-dialog" } as object }}
    >
      <DialogTitle>Create user</DialogTitle>
      <DialogContent>
        {formError && (
          <Alert severity="error" sx={{ mb: 1 }} data-testid="create-user-error">
            {formError}
          </Alert>
        )}
        <TextField
          label="Username"
          autoFocus
          autoComplete="off"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          error={!!errors.username}
          helperText={errors.username}
          disabled={submitting}
          fullWidth
          margin="dense"
          slotProps={{ htmlInput: { "data-testid": "create-username" } }}
        />
        <TextField
          select
          label="Role"
          value={role}
          onChange={(event) => setRole(event.target.value as Role)}
          error={!!errors.role}
          helperText={errors.role}
          disabled={submitting}
          fullWidth
          margin="dense"
          slotProps={{ select: { native: true }, htmlInput: { "data-testid": "create-role" } }}
        >
          {ROLE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </TextField>
        <PasswordFields
          password={password}
          confirm={confirm}
          onPassword={setPassword}
          onConfirm={setConfirm}
          errors={errors}
          disabled={submitting}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={submitting} data-testid="create-user-submit">
          {submitting ? "Creating…" : "Create user"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
