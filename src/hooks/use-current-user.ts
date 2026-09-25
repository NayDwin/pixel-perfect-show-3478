import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "operator";

export function useCurrentUser() {
  const query = useQuery({
    queryKey: ["current-user"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) return null;
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("display_name, email").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      const role: AppRole = roles?.some((r) => r.role === "admin") ? "admin" : "operator";
      return {
        user,
        profile: profile ?? { display_name: user.email?.split("@")[0] ?? "", email: user.email ?? "" },
        role,
      };
    },
  });
  return {
    user: query.data?.user ?? null,
    profile: query.data?.profile ?? null,
    role: query.data?.role ?? null,
    isLoading: query.isLoading,
  };
}

export const roleLabel = (role: AppRole | null) =>
  role === "admin" ? "Administration" : role === "operator" ? "Operational" : "";
