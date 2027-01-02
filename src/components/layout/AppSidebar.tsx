import { useLocation } from "react-router-dom";
import {
  Trophy,
  Settings,
  Medal,
  ShieldCheck,
  BarChart3,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { Badge } from "@/components/ui/badge";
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
import { useOrganizerApprovalsList } from "@/hooks/useOrganizerApprovals";

const navItems = {
  organizer: [
    { title: "Tournament workspace", url: "/tournaments", icon: Trophy },
    { title: "Standings", url: "/leaderboards", icon: Medal },
    { title: "My Analytics", url: "/my-analytics", icon: BarChart3 },
  ],
  participant: [
    { title: "My tournament", url: "/participant", icon: Trophy },
    { title: "My Analytics", url: "/my-analytics", icon: BarChart3 },
    { title: "Standings", url: "/leaderboards", icon: Medal },
  ],
};

const settingsNavItems = [
  { title: "Settings", url: "/settings", icon: Settings, roles: ['organizer', 'participant'] },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const { userRole, isMasterOrganizer } = useAuth();
  const { data: approvalsData } = useOrganizerApprovalsList(isMasterOrganizer);
  const collapsed = state === "collapsed";
  const pendingCount = approvalsData?.pendingCount ?? 0;

  const isActive = (path: string) => location.pathname.startsWith(path);
  const isApprovalsActive =
    location.pathname === "/settings" &&
    new URLSearchParams(location.search).get("tab") === "approvals";

  // Filter nav items based on user role
  const filteredNavItems = userRole ? navItems[userRole] : [];
  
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
              {isMasterOrganizer && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isApprovalsActive}
                    tooltip="Organizer Approvals"
                  >
                    <NavLink
                      to="/settings?tab=approvals"
                      className="flex items-center justify-between gap-2 w-full"
                      activeClassName="bg-sidebar-accent text-sidebar-accent-foreground"
                    >
                      <span className="flex items-center gap-3">
                        <ShieldCheck className="h-4 w-4" />
                        <span>Approvals</span>
                      </span>
                      {!collapsed && pendingCount > 0 && (
                        <Badge className="h-5 px-1.5 text-[10px] bg-amber-500 text-slate-950 hover:bg-amber-500">
                          {pendingCount}
                        </Badge>
                      )}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              {filteredSettingsItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.url) && !isApprovalsActive}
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
