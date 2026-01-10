import { useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Trophy,
  Users,
  UsersRound,
  BarChart3,
  Settings,
  Medal,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";

// Navigation items with role restrictions
const navItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, roles: ['organizer'] },
  { title: "Tournaments", url: "/tournaments", icon: Trophy, roles: ['organizer'] },
  { title: "Participants", url: "/participants", icon: Users, roles: ['organizer'] },
  { title: "Teams", url: "/teams", icon: UsersRound, roles: ['organizer'] },
  { title: "Leaderboards", url: "/leaderboards", icon: Medal, roles: ['organizer', 'participant'] },
  { title: "Reports", url: "/reports", icon: BarChart3, roles: ['organizer'] },
];

const settingsNavItems = [
  { title: "Settings", url: "/settings", icon: Settings, roles: ['organizer', 'participant'] },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const { userRole } = useAuth();
  const collapsed = state === "collapsed";

  const isActive = (path: string) => location.pathname.startsWith(path);

  // Filter nav items based on user role
  const filteredNavItems = navItems.filter(item => 
    !userRole || item.roles.includes(userRole)
  );
  
  const filteredSettingsItems = settingsNavItems.filter(item =>
    !userRole || item.roles.includes(userRole)
  );

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Trophy className="h-4 w-4 text-primary-foreground" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="font-semibold text-sidebar-foreground text-sm">
                TennisOnTable
              </span>
              <span className="text-xs text-sidebar-foreground/60">
                Tournament Manager
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/50">
            Main Menu
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredNavItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.url)}
                    tooltip={item.title}
                  >
                    <NavLink
                      to={item.url}
                      className="flex items-center gap-3"
                      activeClassName="bg-sidebar-accent text-sidebar-accent-foreground"
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/50">
            System
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredSettingsItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.url)}
                    tooltip={item.title}
                  >
                    <NavLink
                      to={item.url}
                      className="flex items-center gap-3"
                      activeClassName="bg-sidebar-accent text-sidebar-accent-foreground"
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4">
        {!collapsed && (
          <div className="text-xs text-sidebar-foreground/50 text-center">
            © 2024 TennisOnTable
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
