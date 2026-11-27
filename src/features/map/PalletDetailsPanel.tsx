import CloseIcon from "@mui/icons-material/Close";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { errorMessage } from "../../api/client";
import { getPallet } from "../../api/endpoints";
import type { Pallet, PalletDetail, WarehouseLocation } from "../../api/types";
import { formatDateTime } from "../../format";

interface Props {
  /** The selected cell as it is now (from the latest poll). */
  location: WarehouseLocation | undefined;
  /** The pallet that was in the cell when the user selected it (null = cell was free). */
  selectedPalletId: number | null;
  canOperate: boolean;
  onClose: () => void;
  /** Forget the old selection and show what is in the cell now. */
  onShowCurrent: () => void;
  onLoadHere?: (code: string) => void;
  onUnload?: (code: string, pallet: Pallet) => void;
}

function Field({ label, value, testId }: { label: string; value: string | number; testId: string }) {
  return (
    <>
      <Typography component="dt" variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" sx={{ m: 0, fontWeight: 500, wordBreak: "break-word" }} data-testid={testId}>
        {value}
      </Typography>
    </>
  );
}

/** Loads the full pallet (with its movement history) when the selection changes. */
function usePalletDetails(palletId: number | null) {
  const [details, setDetails] = useState<PalletDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDetails(null);
    setError(null);
    if (palletId === null) return;
    let cancelled = false; // ignore the answer if the user selected something else meanwhile
    getPallet(palletId)
      .then((data) => !cancelled && setDetails(data))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [palletId]);

  return { details, error };
}

/**
 * Side panel (bottom sheet on phones) for the selected cell: pallet details and
 * history for an occupied cell, or "Load here" for a free one. If another session
 * unloads the pallet while the panel is open, a notice replaces the stale details.
 */
export default function PalletDetailsPanel(props: Props) {
  const { location, selectedPalletId, canOperate, onClose, onShowCurrent, onLoadHere, onUnload } = props;
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const currentPallet = location?.pallet ?? null;
  const isStale = selectedPalletId !== null && currentPallet?.id !== selectedPalletId;
  // Stale: load the old pallet (for its number in the notice); otherwise the one shown.
  const { details, error } = usePalletDetails(isStale ? selectedPalletId : (currentPallet?.id ?? null));

  return (
    <Drawer
      anchor={isDesktop ? "right" : "bottom"}
      open={!!location}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: isDesktop
            ? { width: 400 }
            : { maxHeight: "85vh", borderTopLeftRadius: 16, borderTopRightRadius: 16 },
          "data-testid": "details-panel",
        } as object,
      }}
    >
      {location && (
        <Box sx={{ p: 2.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
            <Typography variant="h6" component="h2" sx={{ flexGrow: 1 }}>
              Location {location.code}
            </Typography>
            <IconButton aria-label="Close details" onClick={onClose} data-testid="details-close">
              <CloseIcon />
            </IconButton>
          </Box>

          {isStale ? (
            <Alert
              severity="warning"
              data-testid="details-stale-notice"
              action={
                <Button color="inherit" size="small" onClick={onShowCurrent}>
                  Show current
                </Button>
              }
            >
              Pallet {details?.pallet_number ?? ""} is no longer in {location.code} — it was unloaded in another
              session{currentPallet ? `, and the location now holds ${currentPallet.pallet_number}` : ""}.
            </Alert>
          ) : currentPallet ? (
            <>
              <Box
                component="dl"
                sx={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 2, rowGap: 1, m: 0 }}
              >
                <Field label="Pallet number" value={currentPallet.pallet_number} testId="detail-pallet-number" />
                <Field label="Barcode" value={currentPallet.barcode} testId="detail-barcode" />
                <Field label="Product" value={currentPallet.product_name} testId="detail-product" />
                <Field label="Quantity" value={currentPallet.quantity} testId="detail-quantity" />
                <Field label="Location" value={location.code} testId="detail-location" />
                <Field label="Loaded at" value={formatDateTime(currentPallet.loaded_at)} testId="detail-loaded-at" />
                <Field label="Loaded by" value={currentPallet.loaded_by} testId="detail-loaded-by" />
              </Box>

              {canOperate && onUnload && (
                <Button
                  variant="contained"
                  color="error"
                  fullWidth
                  sx={{ mt: 3 }}
                  onClick={() => onUnload(location.code, currentPallet)}
                  data-testid="details-unload"
                >
                  Unload to A1
                </Button>
              )}

              <Divider sx={{ my: 3 }} />
              <Typography variant="subtitle1" component="h3" gutterBottom>
                Movement history
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
              {!details && !error && <CircularProgress size={24} />}
              {details && (
                <List dense disablePadding data-testid="details-movements">
                  {details.movements.map((movement) => (
                    <ListItem key={movement.id} disableGutters>
                      <ListItemText
                        primary={`${movement.type === "load" ? "Loaded to" : "Unloaded from"} ${movement.location}`}
                        secondary={`${formatDateTime(movement.created_at)} · ${movement.user}`}
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </>
          ) : (
            <>
              <Typography data-testid="details-free">This storage location is free.</Typography>
              {canOperate && onLoadHere && (
                <Button
                  variant="contained"
                  fullWidth
                  sx={{ mt: 3 }}
                  onClick={() => onLoadHere(location.code)}
                  data-testid="details-load-here"
                >
                  Load a pallet here
                </Button>
              )}
            </>
          )}
        </Box>
      )}
    </Drawer>
  );
}
