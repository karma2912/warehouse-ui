import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { NotifierProvider } from "./components/Notifier";
import { theme } from "./theme";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <NotifierProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </NotifierProvider>
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
);
