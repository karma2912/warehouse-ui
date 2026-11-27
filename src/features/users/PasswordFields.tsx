import TextField from "@mui/material/TextField";

interface Props {
  password: string;
  confirm: string;
  onPassword: (value: string) => void;
  onConfirm: (value: string) => void;
  errors: { password?: string; confirm?: string };
  disabled: boolean;
  label?: string;
}

/** Password + confirmation, shared by "Create user" and "Reset password". */
export default function PasswordFields({ password, confirm, onPassword, onConfirm, errors, disabled, label }: Props) {
  return (
    <>
      <TextField
        label={label ?? "Password"}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => onPassword(event.target.value)}
        error={!!errors.password}
        helperText={errors.password ?? "At least 8 characters; not a common or all-number password."}
        disabled={disabled}
        fullWidth
        margin="dense"
        slotProps={{ htmlInput: { "data-testid": "password-input" } }}
      />
      <TextField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        value={confirm}
        onChange={(event) => onConfirm(event.target.value)}
        error={!!errors.confirm}
        helperText={errors.confirm}
        disabled={disabled}
        fullWidth
        margin="dense"
        slotProps={{ htmlInput: { "data-testid": "password-confirm" } }}
      />
    </>
  );
}
