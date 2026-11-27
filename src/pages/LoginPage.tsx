import WarehouseIcon from "@mui/icons-material/Warehouse";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router";
import { ApiError } from "../api/client";
import { wakeUpServer } from "../api/endpoints";
import { useAuth, type LoginPageState } from "../auth/AuthContext";

// A free-tier API that has been idle sleeps; the first request can take up to a minute.
const SLOW_HINT_AFTER_MS = 3000;
const KEEP_TRYING_FOR_MS = 75_000;
const RETRY_EVERY_MS = 3000;

/** The server isn't answering yet (asleep, or its proxy replies 502-504 while it starts). */
const isWakingUp = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || (error.status >= 502 && error.status <= 504));

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function loginErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
  switch (error.code) {
    case "invalid_credentials":
      return "Wrong username or password.";
    case "account_disabled":
      return error.message; // "This account has been deactivated. Contact an administrator."
    case "network_error":
      return "Can't reach the server — the hosted API may be waking up (free tier). Please try again in a moment.";
    case "validation_error":
      return "Enter your username and password.";
    default:
      return error.message;
  }
}

export default function LoginPage() {
  const { user, sessionEnd, login } = useAuth();
  const state = useLocation().state as LoginPageState | null;
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [slow, setSlow] = useState(false);

  // Start waking the API while the user is still typing.
  useEffect(() => {
    void wakeUpServer();
  }, []);

  // Already logged in (or just logged in): go to the page they wanted, else the map.
  if (user) return <Navigate to={state?.from ?? "/"} replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setSlow(false);
    const hintTimer = setTimeout(() => setSlow(true), SLOW_HINT_AFTER_MS);
    const giveUpAt = Date.now() + KEEP_TRYING_FOR_MS;
    try {
      // Retry only while the server is waking up; wrong passwords etc. fail at once.
      for (;;) {
        try {
          await login(username.trim(), password);
          return; // logged in: <Navigate> above takes over
        } catch (err) {
          if (!isWakingUp(err) || Date.now() + RETRY_EVERY_MS > giveUpAt) throw err;
          setSlow(true);
          await sleep(RETRY_EVERY_MS);
        }
      }
    } catch (err) {
      setError(loginErrorMessage(err));
      setSubmitting(false);
    } finally {
      clearTimeout(hintTimer);
    }
  }

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2 }}>
      <Paper component="form" onSubmit={handleSubmit} noValidate sx={{ p: 4, width: "100%", maxWidth: 400 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
          <WarehouseIcon color="primary" aria-hidden />
          <Typography variant="h5" component="h1">
            Warehouse login
          </Typography>
        </Box>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Sign in with the account your administrator gave you.
        </Typography>

        {sessionEnd?.message && !error && (
          <Alert severity="info" sx={{ mb: 2 }} data-testid="login-message">
            {sessionEnd.message}
          </Alert>
        )}
        {submitting && slow && (
          <Alert severity="info" sx={{ mb: 2 }} data-testid="login-slow-hint">
            The hosted API may take up to a minute to wake up (free tier)… still trying.
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} data-testid="login-error">
            {error}
          </Alert>
        )}

        <TextField
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          autoFocus
          fullWidth
          margin="normal"
          slotProps={{ htmlInput: { "data-testid": "login-username" } }}
        />
        <TextField
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          fullWidth
          margin="normal"
          slotProps={{ htmlInput: { "data-testid": "login-password" } }}
        />
        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={submitting}
          sx={{ mt: 2 }}
          data-testid="login-submit"
        >
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </Paper>
    </Box>
  );
}
