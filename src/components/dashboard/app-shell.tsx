import { createContext, useContext, useState, type ReactNode } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { TopBar } from "@/components/dashboard/top-bar";
import { ComposerDrawer } from "@/components/dashboard/composer-drawer";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace";
import type { Campaign } from "@/lib/data";

const ComposerContext = createContext<(c?: Campaign | null) => void>(() => {});
export const useComposer = () => useContext(ComposerContext);

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <WorkspaceProvider>
      <Shell>{children}</Shell>
    </WorkspaceProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const { current, isLoading, error } = useWorkspace();
  const openComposer = (c?: Campaign | null) => {
    setCampaign(c ?? null);
    setOpen(true);
  };

  return (
    <ComposerContext.Provider value={openComposer}>
      <TooltipProvider delayDuration={200}>
        <SidebarProvider>
          <div className="flex min-h-screen w-full bg-background">
            <AppSidebar onCompose={() => openComposer(null)} />
            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar />
              <main className="flex-1 space-y-5 px-4 py-5 sm:px-6 sm:py-6">
                {isLoading ? (
                  <div className="flex items-center gap-2 py-20 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" /> Loading your workspace…
                  </div>
                ) : error ? (
                  <div className="surface-card flex items-center gap-2 p-5 text-sm text-destructive">
                    <AlertCircle className="size-4" /> Couldn't load your workspace: {error.message}
                  </div>
                ) : !current ? (
                  <div className="surface-card p-8 text-center text-sm text-muted-foreground">
                    You're not a member of any workspace yet.
                  </div>
                ) : (
                  children
                )}
              </main>
            </div>
            {current && (
              <ComposerDrawer
                key={campaign?.id ?? "new"}
                open={open}
                onOpenChange={setOpen}
                campaign={campaign}
              />
            )}
          </div>
        </SidebarProvider>
      </TooltipProvider>
    </ComposerContext.Provider>
  );
}
