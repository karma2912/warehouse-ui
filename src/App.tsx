import { Route, Routes } from "react-router";
import { RequireAuth, RequireRole } from "./auth/guards";
import { ADMIN_ROLES, DASHBOARD_ROLES } from "./auth/roles";
import AppShell from "./components/AppShell";
import MapPage from "./features/map/MapPage";
import ShuttlePage from "./features/shuttle/ShuttlePage";
import DashboardPage from "./features/dashboard/DashboardPage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import UsersPage from "./features/users/UsersPage";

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
              <DashboardPage />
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
