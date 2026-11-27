import CircularProgress from "@mui/material/CircularProgress";
import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { RequireAuth, RequireRole } from "./auth/guards";
import { ADMIN_ROLES, DASHBOARD_ROLES } from "./auth/roles";
import AppShell from "./components/AppShell";
import MapPage from "./features/map/MapPage";
import ShuttlePage from "./features/shuttle/ShuttlePage";
import UsersPage from "./features/users/UsersPage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";

// The dashboard pulls in the chart library (Recharts, the largest dependency); load it
// only when an auditor/admin opens the dashboard, so the login page and map start faster.
const DashboardPage = lazy(() => import("./features/dashboard/DashboardPage"));

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<MapPage />} />
        <Route path="shuttle" element={<ShuttlePage />} />
        <Route
          path="dashboard"
          element={
            <RequireRole roles={DASHBOARD_ROLES}>
              <Suspense fallback={<CircularProgress aria-label="Loading the dashboard" />}>
                <DashboardPage />
              </Suspense>
            </RequireRole>
          }
        />
        <Route
          path="users"
          element={
            <RequireRole roles={ADMIN_ROLES}>
              <UsersPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
