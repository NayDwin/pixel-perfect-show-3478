import { useRouterState } from "@tanstack/react-router";
import { useWorkspace } from "@/lib/workspace";
import {
  BarChart3,
  ChevronsUpDown,
  Check,
  Feather,
  LayoutDashboard,
  Mail,
  Settings,
  Users,
  Tag,
  Workflow,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser, roleLabel } from "@/hooks/use-current-user";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const navItems = [
  { title: "Dashboard", icon: LayoutDashboard, to: "/dashboard" as const },
  { title: "Posts", icon: Mail },
  { title: "Audience", icon: Users, to: "/subscribers" as const },
  { title: "Tags", icon: Tag, to: "/tags" as const },
  { title: "Analytics", icon: BarChart3 },
  { title: "Automations", icon: Workflow },
  { title: "Settings", icon: Settings },
];

export function AppSidebar({ onCompose }: { onCompose: () => void }) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { workspaces, current, setCurrentId, canEdit } = useWorkspace();
  const workspace = current?.name ?? "…";
  const { profile, role } = useCurrentUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const displayName = profile?.display_name || "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="gap-3 p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-sidebar-accent">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Feather className="size-4" />
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{workspace}</span>
                    <span className="block truncate text-xs capitalize text-muted-foreground">
                      {current ? `${current.plan} · ${current.role}` : ""}
                    </span>
                  </span>
                  <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Workspaces
            </DropdownMenuLabel>
            {workspaces.map((w) => (
              <DropdownMenuItem key={w.id} onClick={() => setCurrentId(w.id)}>
                <span className="flex-1">
                  <span className="block text-sm">{w.name}</span>
                  <span className="block text-xs capitalize text-muted-foreground">{w.role}</span>
                </span>
                {current?.id === w.id && <Check className="size-4 text-brand" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => toast("Creating extra workspaces is coming soon.")}>
              <Sparkles className="size-4" /> New workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {canEdit && (
          <Button
            variant="brand"
            onClick={onCompose}
            className={collapsed ? "w-full px-0" : "w-full justify-start"}
          >
            <Feather />
            {!collapsed && <span>Write New Post</span>}
          </Button>
        )}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          {!collapsed && (
            <SidebarGroupLabel className="text-[11px] font-medium uppercase tracking-wider">
              Workspace
            </SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    isActive={item.to === pathname}
                    tooltip={item.title}
                    onClick={() => {
                      if (item.to) navigate({ to: item.to });
                      else toast(`${item.title} is coming soon.`);
                    }}
                  >
                    <item.icon className="size-4" />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-2.5 rounded-lg border border-sidebar-border p-2 text-left transition-colors hover:bg-sidebar-accent">
              <Avatar className="size-7">
                <AvatarFallback className="bg-brand-soft text-xs font-semibold text-brand">
                  {initials}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{displayName}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {profile?.email}
                    </span>
                  </span>
                  <Badge variant={role === "admin" ? "brand" : "success"} className="shrink-0 text-[10px]">
                    {role === "admin" ? "Admin" : "Ops"}
                  </Badge>
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel>
              {displayName} · {roleLabel(role)}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>Account settings</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut className="size-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
