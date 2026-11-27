import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { useEffect, useRef, useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { unloadPallet } from "../../api/endpoints";
import type { OperationResult, Pallet } from "../../api/types";

export interface UnloadTarget {
  code: string;
  pallet: Pallet;
}

interface Props {
  target: UnloadTarget | null; // null = closed
  onClose: () => void;
  onUnloaded: (result: OperationResult) => void;
  onConflict: () => void; // the warehouse changed: refresh the map
}

export default function UnloadConfirmDialog({ target, onClose, onUnloaded, onConflict }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false); // after a conflict, retrying makes no sense
  const submittingRef = useRef(false);

  useEffect(() => {
    setError(null);
    setBlocked(false);
  }, [target]);

  async function confirm() {
    if (!target || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      // Sends the pallet id too: the API refuses if the cell now holds a different pallet.
      onUnloaded(await unloadPallet(target.code, target.pallet.id));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(`${err.message} The map has been refreshed.`);
        setBlocked(true);
        onConflict();
      } else {
        setError(errorMessage(err));
        if (err instanceof ApiError && err.status === 0) onConflict();
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={!!target}
      onClose={submitting ? undefined : onClose}
      slotProps={{ paper: { "data-testid": "unload-dialog" } as object }}
    >
      <DialogTitle>Unload pallet</DialogTitle>
      <DialogContent>
        {target && (
          <DialogContentText>
            Unload pallet <strong>{target.pallet.pallet_number}</strong> ({target.pallet.product_name}) from{" "}
            <strong>{target.code}</strong>? It will return to A1 and leave warehouse stock.
          </DialogContentText>
        )}
        {error && (
          <Alert severity={blocked ? "warning" : "error"} sx={{ mt: 2 }} data-testid="unload-error">
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={submitting} data-testid="unload-cancel">
          {blocked ? "Close" : "Cancel"}
        </Button>
        {!blocked && (
          <Button variant="contained" color="error" onClick={confirm} disabled={submitting} data-testid="unload-confirm">
            {submitting ? "Unloading…" : "Unload"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
