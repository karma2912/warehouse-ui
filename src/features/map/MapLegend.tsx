import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import SwapVertIcon from "@mui/icons-material/SwapVert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { cellColors } from "../../theme";

function Item(props: { color: string; icon: ReactNode; label: string; text: string; striped?: boolean }) {
  return (
    <Box component="li" sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <Box
        aria-hidden
        sx={{
          width: 32,
          height: 32,
          flexShrink: 0,
          borderRadius: 1,
          display: "grid",
          placeItems: "center",
          color: "#fff",
          bgcolor: props.color,
          ...(props.striped && {
            backgroundImage: "repeating-linear-gradient(45deg, transparent 0 5px, rgba(255,255,255,0.15) 5px 10px)",
            border: "2px dashed rgba(255,255,255,0.7)",
          }),
        }}
      >
        {props.icon}
      </Box>
      <Box>
        <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }}>{props.label}</Typography>
        <Typography variant="body2" color="text.secondary">
          {props.text}
        </Typography>
      </Box>
    </Box>
  );
}

export default function MapLegend() {
  return (
    <Box
      component="ul"
      aria-label="Map legend"
      data-testid="map-legend"
      sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.5 }}
    >
      <Item
        color={cellColors.free}
        icon={<CheckCircleOutlineIcon fontSize="small" />}
        label="Free"
        text="Storage location with no pallet."
      />
      <Item
        color={cellColors.occupied}
        icon={<Inventory2Icon fontSize="small" />}
        label="Occupied"
        text="Holds one pallet (number shown). Select it for details."
      />
      <Item
        color={cellColors.transfer}
        icon={<SwapVertIcon fontSize="small" />}
        label="Transfer point (A1)"
        text="Where pallets enter and leave. Not a storage location."
        striped
      />
    </Box>
  );
}
