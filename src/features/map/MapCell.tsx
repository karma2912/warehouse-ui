import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import SwapVertIcon from "@mui/icons-material/SwapVert";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import type { WarehouseLocation } from "../../api/types";
import { cellColors } from "../../theme";

const STATE_LABEL = { free: "Free", occupied: "Occupied", transfer: "Transfer" } as const;
const STATE_ICON = { free: CheckCircleOutlineIcon, occupied: Inventory2Icon, transfer: SwapVertIcon } as const;

const pulse = keyframes`
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); box-shadow: 0 0 0 4px #ffb300; }
`;

/** What a screen reader announces, e.g. "B2, occupied, pallet PLT-0042". */
export function cellAriaLabel(location: WarehouseLocation): string {
  if (location.state === "transfer") return `${location.code}, transfer point`;
  if (location.state === "occupied") return `${location.code}, occupied, pallet ${location.pallet?.pallet_number}`;
  return `${location.code}, free`;
}

interface Props {
  location: WarehouseLocation;
  selected: boolean;
  highlighted: boolean; // brief pulse after the user's own load/unload
  onSelect: (code: string) => void;
}

/**
 * One square of the map. State is shown three ways - colour, icon and text - so
 * colour is never the only signal. Storage cells are buttons; A1 is not (no stock
 * actions happen there).
 */
export default function MapCell({ location, selected, highlighted, onSelect }: Props) {
  const { code, state, pallet } = location;
  const Icon = STATE_ICON[state];

  const content = (
    <>
      <Typography component="span" sx={{ fontWeight: 700, lineHeight: 1.1, fontSize: { xs: "0.85rem", sm: "1.15rem" } }}>
        {code}
      </Typography>
      <Icon aria-hidden sx={{ fontSize: { xs: 14, sm: 22 } }} />
      <Typography
        component="span"
        sx={{ fontWeight: 600, lineHeight: 1.1, textTransform: "uppercase", fontSize: { xs: "0.55rem", sm: "0.72rem" } }}
      >
        {STATE_LABEL[state]}
        {state === "transfer" && (
          // "Transfer point" on wider screens; phones only have room for one word.
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            {" point"}
          </Box>
        )}
      </Typography>
      {pallet && (
        <Typography
          component="span"
          noWrap
          title={pallet.pallet_number}
          sx={{ maxWidth: "100%", lineHeight: 1.1, fontSize: { xs: "0.55rem", sm: "0.7rem" } }}
          data-testid={`cell-${code}-pallet`}
        >
          {pallet.pallet_number}
        </Typography>
      )}
    </>
  );

  const sx: SxProps<Theme> = {
    aspectRatio: "1 / 1", // stays square at any width
    width: "100%",
    minWidth: 0,
    p: { xs: 0.25, sm: 0.5 },
    gap: { xs: 0, sm: 0.25 },
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    overflow: "hidden",
    borderRadius: 1.5,
    color: "#fff",
    bgcolor: cellColors[state],
    boxShadow: selected ? "inset 0 0 0 3px #fff, 0 0 0 3px #1e3a5f" : "none",
    animation: highlighted ? `${pulse} 0.8s ease-in-out 3` : "none",
  };

  if (state === "transfer") {
    return (
      <Box
        role="img"
        aria-label={cellAriaLabel(location)}
        data-testid={`cell-${code}`}
        data-state={state}
        sx={{
          ...sx,
          // Diagonal stripes + dashed border: A1 looks different even without colour.
          backgroundImage: "repeating-linear-gradient(45deg, transparent 0 8px, rgba(255,255,255,0.12) 8px 16px)",
          border: "2px dashed rgba(255,255,255,0.7)",
        }}
      >
        {content}
      </Box>
    );
  }

  return (
    <ButtonBase
      focusRipple
      onClick={() => onSelect(code)}
      aria-label={cellAriaLabel(location)}
      aria-pressed={selected}
      data-testid={`cell-${code}`}
      data-state={state}
      data-highlighted={highlighted || undefined}
      sx={{
        ...sx,
        "&:hover": { filter: "brightness(1.12)" },
        "&.Mui-focusVisible": { outline: "3px solid #ff9800", outlineOffset: 2 },
      }}
    >
      {content}
    </ButtonBase>
  );
}
