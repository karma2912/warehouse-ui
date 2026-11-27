import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import WarehouseIcon from "@mui/icons-material/Warehouse";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useState } from "react";
import { NavLink, Outlet } from "react-router";
import { useAuth, useCurrentUser } from "../auth/AuthContext";
import { ROLE_LABELS, hasRole } from "../auth/roles";
import { NAV_ITEMS } from "../navigation";

/** Top bar with navigation (buttons on desktop, a drawer on mobile) around every page. */
export default function AppShell() {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const items = NAV_ITEMS.filter((item) => hasRole(user, item.roles));

  return (
    <>
      <AppBar position="sticky">
        <Toolbar sx={{ gap: 1 }}>
          {!isDesktop && (
            <IconButton color="inherit" edge="start" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>
              <MenuIcon />
            </IconButton>
          )}
          <WarehouseIcon aria-hidden />
          <Typography variant="h6" component="span" sx={{ mr: 2 }}>
            Warehouse
          </Typography>

          {isDesktop && (
            <Box component="nav" aria-label="Main" sx={{ display: "flex", gap: 0.5 }}>
              {items.map((item) => (
                <Button
                  key={item.path}
                  component={NavLink}
                  to={item.path}
                  end={item.path === "/"}
                  color="inherit"
                  startIcon={item.icon}
                  data-testid={item.testId}
                  sx={{ "&.active": { bgcolor: "rgba(255,255,255,0.18)" } }}
                >
                  {item.label}
                </Button>
              ))}
            </Box>
          )}

          <Box sx={{ flexGrow: 1 }} />
          <Box data-testid="user-badge" sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
            <Typography
              noWrap
              sx={{ display: { xs: "none", sm: "block" }, maxWidth: 180 }}
              data-testid="user-name"
            >
              {user.username}
            </Typography>
            <Chip
              label={ROLE_LABELS[user.role]}
              size="small"
              data-testid="user-role"
              sx={{ bgcolor: "rgba(255,255,255,0.9)", fontWeight: 600 }}
            />
          </Box>
          {isDesktop ? (
            <Button color="inherit" startIcon={<LogoutIcon />} onClick={() => logout()} data-testid="logout-button">
              Log out
            </Button>
          ) : (
            <IconButton color="inherit" aria-label="Log out" onClick={() => logout()} data-testid="logout-button">
              <LogoutIcon />
            </IconButton>
          )}
        </Toolbar>
      </AppBar>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Box component="nav" aria-label="Main" sx={{ width: 260 }}>
          <Typography variant="subtitle2" sx={{ px: 2, pt: 2, color: "text.secondary" }}>
            {user.username} · {ROLE_LABELS[user.role]}
          </Typography>
          <List>
            {items.map((item) => (
              <ListItemButton
                key={item.path}
                component={NavLink}
                to={item.path}
                end={item.path === "/"}
                onClick={() => setDrawerOpen(false)}
                data-testid={item.testId}
                sx={{ "&.active": { bgcolor: "action.selected" } }}
              >
                <ListItemIcon>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            ))}
          </List>
        </Box>
      </Drawer>

      <Container component="main" maxWidth="lg" sx={{ py: 3, px: 2 }}>
        <Outlet />
      </Container>
    </>
  );
}
