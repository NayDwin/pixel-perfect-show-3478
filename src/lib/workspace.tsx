import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type WorkspaceRole = Database["public"]["Enums"]["workspace_role"];
export interface WorkspaceItem {
  id: string;
  name: string;
  plan: string;
  role: WorkspaceRole;
}

interface Ctx {
  workspaces: WorkspaceItem[];
  current: WorkspaceItem | null;
  setCurrentId: (id: string) => void;
  canEdit: boolean;
  isLoading: boolean;
  error: Error | null;
}

const WorkspaceContext = createContext<Ctx | null>(null);
const STORAGE_KEY = "sifer.workspace";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    setSelected(window.localStorage.getItem(STORAGE_KEY));
  }, []);

  const q = useQuery({
    queryKey: ["workspaces"],
    queryFn: async (): Promise<WorkspaceItem[]> => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return [];
      const { data, error } = await supabase
        .from("workspace_members")
        .select("role, workspaces(id, name, plan)")
        .eq("user_id", auth.user.id)
        .order("created_at");
      if (error) throw error;
      return (data ?? [])
        .filter((m) => m.workspaces)
        .map((m) => ({ ...(m.workspaces as { id: string; name: string; plan: string }), role: m.role }));
    },
  });

  const workspaces = q.data ?? [];
  const current = workspaces.find((w) => w.id === selected) ?? workspaces[0] ?? null;

  const value: Ctx = {
    workspaces,
    current,
    setCurrentId: (id) => {
      window.localStorage.setItem(STORAGE_KEY, id);
      setSelected(id);
    },
    canEdit: !!current && current.role !== "viewer",
    isLoading: q.isLoading,
    error: (q.error as Error) ?? null,
  };
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
