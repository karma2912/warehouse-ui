import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

/** Plain-words explanation of the chart, plus the API's exact definition. */
export default function HistoryExplanation({ definition, capacity }: { definition: string; capacity: number }) {
  return (
    <Box data-testid="history-explanation">
      <Typography variant="subtitle1" component="h3" gutterBottom>
        How to read this chart
      </Typography>
      <Box component="ul" sx={{ pl: 2.5, my: 0, "& li": { mb: 0.75 } }}>
        <li>Each past day shows how many storage locations were occupied at the end of that day (local time).</li>
        <li>Today shows the live occupancy right now, so it always matches the map.</li>
        <li>Free = {capacity} storage locations − occupied. The transfer point A1 is not counted.</li>
        <li>
          Sample history comes from the reproducible demo seed (<code>seed_demo</code>); real loads and unloads
          made in the app are included too.
        </li>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }} data-testid="history-definition">
        Exact definition: {definition}
      </Typography>
    </Box>
  );
}
