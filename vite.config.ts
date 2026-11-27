import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // "" = load every variable (not only VITE_*). Real environment variables
  // take precedence over .env files.
  const env = loadEnv(mode, process.cwd(), "");

  // The evaluator may supply any of these three names; use the first that is set.
  const apiBaseUrl = (
    env.VITE_API_BASE_URL ||
    env.API_BASE_URL ||
    env.REACT_APP_API_BASE_URL ||
    "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");

  const server = {
    host: env.HOST || "127.0.0.1",
    port: Number(env.PORT) || 5173,
    strictPort: true, // fail instead of silently moving to another port
  };

  return {
    plugins: [react()],
    // Replaced at build/dev time, so the app reads one constant (see src/config.ts).
    define: { __API_BASE_URL__: JSON.stringify(apiBaseUrl) },
    server,
    preview: server,
  };
});
