import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { Link } from "react-router";

/** Simple centred message with a way back to the map (403, 404, placeholders). */
export default function MessagePage(props: { title: string; children: ReactNode; testId: string }) {
  return (
    <Paper sx={{ p: 4, textAlign: "center", maxWidth: 560, mx: "auto" }} data-testid={props.testId}>
      <Typography variant="h5" component="h1" gutterBottom>
        {props.title}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        {props.children}
      </Typography>
      <Button component={Link} to="/" variant="contained">
        Back to the map
      </Button>
    </Paper>
  );
}
