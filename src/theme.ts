import { createTheme } from "@mui/material/styles";

/**
 * Map cell colours. White text on each background has a contrast ratio of at
 * least 4.5:1 (WCAG AA): green 5.1:1, red 5.6:1, blue-grey 6.4:1.
 */
export const cellColors = {
  free: "#2e7d32",
  occupied: "#c62828",
  transfer: "#455a64",
} as const;

export const theme = createTheme({
  palette: {
    primary: { main: "#1e3a5f" },
    background: { default: "#f4f6f8" },
  },
  shape: { borderRadius: 8 },
});
