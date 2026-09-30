import { useEffect, useState } from "react";
import { Bell, Search, Users } from "lucide-react";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNavigate } from "@tanstack/react-router";
import { useWorkspace } from "@/lib/workspace";
import { useSubscribers } from "@/lib/data";

const notifications: { id: string; text: string; time: string }[] = [];
const searchItems = [
  { label: "Dashboard", to: "/dashboard" as const },
  { label: "Subscribers", to: "/subscribers" as const },
];

export function TopBar() {
  const navigate = useNavigate();
  const { current } = useWorkspace();
  const subs = useSubscribers(current?.id);
  const activeCount = (subs.data ?? []).filter((s) => s.status === "active").length;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border-strong bg-card/80 px-3 backdrop-blur-xl sm:px-5">
      <SidebarTrigger className="shrink-0" />

      <button
        onClick={() => setOpen(true)}
        className="group flex h-9 flex-1 items-center gap-2 rounded-lg border border-border-strong bg-background px-3 text-sm text-muted-foreground transition-colors hover:border-ring/40 hover:bg-muted/60 sm:max-w-sm"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Search posts, subscribers…</span>
        <kbd className="hidden rounded border border-border-strong bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:block">
          ⌘K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-2">
        <Badge
          variant="neutral"
          className="hidden items-center gap-1.5 rounded-full py-1 font-medium md:flex"
        >
          <Users className="size-3.5 text-success" />
          <span className="text-numeric">{subs.isLoading ? "…" : activeCount.toLocaleString()}</span> Active Subscribers
        </Badge>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell />
              {notifications.length > 0 && <span className="absolute right-2 top-2 size-1.5 rounded-full bg-brand" />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">No notifications yet.</p>}
            {notifications.map((n) => (
              <div key={n.id} className="px-2 py-2">
                <p className="text-sm leading-snug">{n.text}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{n.time}</p>
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Type a command or search…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Jump to">
            {searchItems.map((item) => (
              <CommandItem key={item.to} onSelect={() => { setOpen(false); navigate({ to: item.to }); }}>
                {item.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </header>
  );
}
