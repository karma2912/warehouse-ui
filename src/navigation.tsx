import BatteryChargingFullIcon from "@mui/icons-material/BatteryChargingFull";
import GridViewIcon from "@mui/icons-material/GridView";
import InsightsIcon from "@mui/icons-material/Insights";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import type { ReactElement } from "react";
import type { Role } from "./api/types";
import { ADMIN_ROLES, ALL_ROLES, DASHBOARD_ROLES } from "./auth/roles";

export interface NavItem {
  path: string;
  label: string;
  icon: ReactElement;
  roles: Role[]; // who sees it (the routes in App.tsx use the same lists)
  testId: string;
}

export const NAV_ITEMS: NavItem[] = [
  { path: "/", label: "Map", icon: <GridViewIcon />, roles: ALL_ROLES, testId: "nav-map" },
  { path: "/shuttle", label: "Shuttle", icon: <BatteryChargingFullIcon />, roles: ALL_ROLES, testId: "nav-shuttle" },
  { path: "/dashboard", label: "Dashboard", icon: <InsightsIcon />, roles: DASHBOARD_ROLES, testId: "nav-dashboard" },
  { path: "/users", label: "Users", icon: <ManageAccountsIcon />, roles: ADMIN_ROLES, testId: "nav-users" },
];
