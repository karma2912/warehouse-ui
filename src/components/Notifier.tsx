import Alert, { type AlertColor } from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Notify = (message: string, severity?: AlertColor) => void;

const NotifierContext = createContext<Notify | null>(null);

interface Toast {
  id: number;
  message: string;
  severity: AlertColor;
}

/** App-wide toast messages ("Pallet X loaded to B2"). Shows the latest one. */
export function NotifierProvider({ children }: { children: ReactNode }) {
  // `open` is separate from `toast` so the text stays visible while the toast fades out.
  const [toast, setToast] = useState<Toast | null>(null);
  const [open, setOpen] = useState(false);

  const notify = useCallback<Notify>((message, severity = "success") => {
    setToast({ id: Date.now(), message, severity });
    setOpen(true);
  }, []);

  return (
    <NotifierContext.Provider value={notify}>
      {children}
      <Snackbar
        key={toast?.id}
        open={open}
        autoHideDuration={5000}
        onClose={(_, reason) => reason !== "clickaway" && setOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={toast?.severity ?? "success"}
          variant="filled"
          onClose={() => setOpen(false)}
          data-testid="toast"
          sx={{ width: "100%" }}
        >
          {toast?.message}
        </Alert>
      </Snackbar>
    </NotifierContext.Provider>
  );
}

export function useNotify(): Notify {
  const notify = useContext(NotifierContext);
  if (!notify) throw new Error("useNotify must be used inside <NotifierProvider>");
  return notify;
}
