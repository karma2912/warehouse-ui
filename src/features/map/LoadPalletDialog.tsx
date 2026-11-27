import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { loadPallet } from "../../api/endpoints";
import type { OperationResult } from "../../api/types";
import { MAX_QUANTITY, toLoadRequest, validateLoad, type LoadFormErrors, type LoadFormValues } from "./loadValidation";

interface Props {
  open: boolean;
  initialLocation: string | null; // pre-selected when opened from a free cell
  freeCodes: string[]; // free storage locations right now (updates with polling)
  onClose: () => void;
  onLoaded: (result: OperationResult) => void;
  onConflict: () => void; // the warehouse changed: refresh the map
}

const EMPTY: LoadFormValues = { pallet_number: "", barcode: "", product_name: "", quantity: "", location: "" };

// Extra guidance for the API's 409 codes.
const CONFLICT_HINTS: Record<string, string> = {
  location_occupied: "Someone else may have just used it. The list of free locations is refreshed — choose another one.",
  duplicate_pallet_number: "A pallet with this number is already in the warehouse.",
  duplicate_barcode: "A pallet with this barcode is already in the warehouse.",
  transfer_point_not_allowed: "Choose a storage location instead.",
};

/** Turn an API error into per-field messages plus one message for the top of the form. */
function describeError(error: unknown): { fields: LoadFormErrors; message: string } {
  if (!(error instanceof ApiError)) return { fields: {}, message: errorMessage(error) };
  const fields: LoadFormErrors = {};
  for (const key of Object.keys(EMPTY) as (keyof LoadFormValues)[]) {
    if (error.errors[key]?.[0]) fields[key] = error.errors[key][0];
  }
  if (error.status === 409) return { fields, message: `${error.message} ${CONFLICT_HINTS[error.code] ?? ""}`.trim() };
  if (Object.keys(fields).length) return { fields, message: "Please correct the highlighted fields." };
  return { fields, message: error.message };
}

export default function LoadPalletDialog({ open, initialLocation, freeCodes, onClose, onLoaded, onConflict }: Props) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [values, setValues] = useState<LoadFormValues>(EMPTY);
  const [errors, setErrors] = useState<LoadFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false); // blocks a second click before React re-renders

  // A fresh form every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setValues({ ...EMPTY, location: initialLocation ?? "" });
    setErrors({});
    setFormError(null);
  }, [open, initialLocation]);

  const update = (field: keyof LoadFormValues) => (event: ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submittingRef.current) return;
    const found = validateLoad(values, freeCodes);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      onLoaded(await loadPallet(toLoadRequest(values)));
    } catch (err) {
      const { fields, message } = describeError(err);
      setErrors(fields);
      setFormError(message);
      if (err instanceof ApiError && (err.status === 409 || err.status === 0)) onConflict();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // The chosen destination may stop being free while the dialog is open (polling).
  // Keep it in the list, disabled, so the user sees what happened.
  const options = values.location && !freeCodes.includes(values.location) ? [values.location, ...freeCodes] : freeCodes;

  const field = (name: keyof LoadFormValues, testId: string) => ({
    value: values[name],
    onChange: update(name),
    error: !!errors[name],
    helperText: errors[name],
    fullWidth: true,
    margin: "dense" as const,
    disabled: submitting,
    slotProps: { htmlInput: { "data-testid": testId } },
  });

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { component: "form", onSubmit: handleSubmit, noValidate: true, "data-testid": "load-dialog" } as object }}
    >
      <DialogTitle>Load pallet</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          The pallet is built at A1 and the shuttle moves it to the destination.
        </Typography>
        {formError && (
          <Alert severity="error" sx={{ my: 1 }} data-testid="load-error">
            {formError}
          </Alert>
        )}
        <TextField label="Pallet number" autoFocus {...field("pallet_number", "load-pallet-number")} />
        <TextField label="Barcode" {...field("barcode", "load-barcode")} />
        <TextField label="Product name" {...field("product_name", "load-product")} />
        <TextField
          label="Quantity"
          {...field("quantity", "load-quantity")}
          slotProps={{ htmlInput: { "data-testid": "load-quantity", inputMode: "numeric" } }}
          helperText={errors.quantity ?? `Whole number, 1 to ${MAX_QUANTITY.toLocaleString("en")}`}
        />
        <TextField
          select
          label="Destination"
          {...field("location", "load-location")}
          slotProps={{ select: { native: true }, htmlInput: { "data-testid": "load-location" }, inputLabel: { shrink: true } }}
          helperText={errors.location ?? `${freeCodes.length} free storage location(s)`}
        >
          <option value="">Choose a free location…</option>
          {options.map((code) => (
            <option key={code} value={code} disabled={!freeCodes.includes(code)}>
              {freeCodes.includes(code) ? code : `${code} (no longer free)`}
            </option>
          ))}
        </TextField>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={submitting} data-testid="load-cancel">
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={submitting} data-testid="load-submit">
          {submitting ? "Loading…" : "Load pallet"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
