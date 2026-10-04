import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Subscriber = Database["public"]["Tables"]["subscribers"]["Row"];
export type SubscriberStatus = Database["public"]["Enums"]["subscriber_status"];
export type Campaign = Database["public"]["Tables"]["campaigns"]["Row"];
export type Segment = Database["public"]["Tables"]["segments"]["Row"];

export type Tag = { id: string; name: string };
export type SubscriberWithTags = Subscriber & { tags: Tag[] };

export function useSubscribers(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ["subscribers", workspaceId],
    enabled: !!workspaceId,
    queryFn: async (): Promise<SubscriberWithTags[]> => {
      const { data, error } = await supabase
        .from("subscribers")
        .select("*, subscriber_tags(tags(id, name))")
        .eq("workspace_id", workspaceId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map(({ subscriber_tags, ...s }) => ({
        ...(s as Subscriber),
        tags: (subscriber_tags ?? [])
          .map((st) => st.tags as Tag | null)
          .filter((t): t is Tag => !!t)
          .sort((a, b) => a.name.localeCompare(b.name)),
      }));
    },
  });
}

export function useTags(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ["tags", workspaceId],
    enabled: !!workspaceId,
    queryFn: async (): Promise<Tag[]> => {
      const { data, error } = await supabase
        .from("tags")
        .select("id, name")
        .eq("workspace_id", workspaceId!)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function customFieldEntries(s: Subscriber): [string, string][] {
  const cf = s.custom_fields;
  if (!cf || typeof cf !== "object" || Array.isArray(cf)) return [];
  return Object.entries(cf as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v)]);
}

export function useCampaigns(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ["campaigns", workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaigns")
        .select("*")
        .eq("workspace_id", workspaceId!)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useSegments(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ["segments", workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("segments")
        .select("*")
        .eq("workspace_id", workspaceId!)
        .order("name");
      if (error) throw error;
      return data;
    },
  });
}

/** Open / click rates computed from campaign_recipients for this workspace. */
export function useEngagement(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ["engagement", workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaign_recipients")
        .select("campaign_id, sent_at, opened_at, clicked_at, campaigns!inner(workspace_id)")
        .eq("campaigns.workspace_id", workspaceId!)
        .not("sent_at", "is", null);
      if (error) throw error;
      const rows = data ?? [];
      const byCampaign: Record<string, { sent: number; opened: number; clicked: number }> = {};
      for (const r of rows) {
        const c = (byCampaign[r.campaign_id] ??= { sent: 0, opened: 0, clicked: 0 });
        c.sent++;
        if (r.opened_at) c.opened++;
        if (r.clicked_at) c.clicked++;
      }
      const sent = rows.length;
      return {
        sent,
        openRate: sent ? (rows.filter((r) => r.opened_at).length / sent) * 100 : null,
        clickRate: sent ? (rows.filter((r) => r.clicked_at).length / sent) * 100 : null,
        byCampaign,
      };
    },
  });
}

export function useSaveSubscriber(workspaceId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: Partial<Subscriber> & { email: string }) => {
      const payload = {
        email: s.email.trim().toLowerCase(),
        first_name: s.first_name || null,
        last_name: s.last_name || null,
        status: s.status ?? "active",
        source: s.source ?? "manual",
        unsubscribed_at:
          s.status && s.status !== "active" ? (s.unsubscribed_at ?? new Date().toISOString()) : null,
      };
      const res = s.id
        ? await supabase.from("subscribers").update(payload).eq("id", s.id)
        : await supabase.from("subscribers").insert({ ...payload, workspace_id: workspaceId! });
      if (res.error) {
        if (res.error.code === "23505") throw new Error("This email is already in your audience.");
        throw res.error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subscribers", workspaceId] }),
  });
}

export function useDeleteSubscriber(workspaceId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("subscribers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subscribers", workspaceId] }),
  });
}

export function useSaveCampaign(workspaceId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: { [K in keyof Campaign]?: Campaign[K] | undefined }) => {
      const payload = {
        title: c.title?.trim() || c.subject?.trim() || "Untitled campaign",
        subject: c.subject ?? "",
        preview_text: c.preview_text ?? "",
        content: c.content ?? "",
        segment_id: c.segment_id ?? null,
        scheduled_at: c.scheduled_at ?? null,
        status: c.status ?? "draft",
      };
      if (c.id) {
        const { data, error } = await supabase
          .from("campaigns")
          .update(payload)
          .eq("id", c.id)
          .select()
          .single();
        if (error) throw error;
        return data;
      }
      const { data: auth } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("campaigns")
        .insert({ ...payload, workspace_id: workspaceId!, created_by: auth.user!.id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["campaigns", workspaceId] }),
  });
}

export const formatDate = (iso: string, withTime = false) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });

/* ---------------- Tags management ---------------- */

export function useTagsWithCounts(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ["tags-counts", workspaceId],
    enabled: !!workspaceId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tags")
        .select("id, name, created_at, subscriber_tags(count)")
        .eq("workspace_id", workspaceId!)
        .order("name");
      if (error) throw error;
      return (data ?? []).map((t) => ({
        id: t.id,
        name: t.name,
        created_at: t.created_at,
        count: (t.subscriber_tags as unknown as { count: number }[])?.[0]?.count ?? 0,
      }));
    },
  });
}

function invalidateTagQueries(qc: ReturnType<typeof useQueryClient>, workspaceId: string | undefined) {
  qc.invalidateQueries({ queryKey: ["tags", workspaceId] });
  qc.invalidateQueries({ queryKey: ["tags-counts", workspaceId] });
  qc.invalidateQueries({ queryKey: ["subscribers", workspaceId] });
}

export const normalizeTagName = (name: string) => name.trim().replace(/\s+/g, " ");

export function useSaveTag(workspaceId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name, existing }: { id?: string; name: string; existing: Tag[] }) => {
      const clean = normalizeTagName(name);
      if (!clean) throw new Error("Tag name is required.");
      if (clean.length > 50) throw new Error("Tag name must be 50 characters or fewer.");
      if (existing.some((t) => t.id !== id && t.name.toLowerCase() === clean.toLowerCase()))
        throw new Error(`A tag named "${clean}" already exists.`);
      const res = id
        ? await supabase.from("tags").update({ name: clean }).eq("id", id).eq("workspace_id", workspaceId!).select("id")
        : await supabase.from("tags").insert({ name: clean, workspace_id: workspaceId! }).select("id");
      if (res.error) {
        if (res.error.code === "23505") throw new Error(`A tag named "${clean}" already exists.`);
        throw res.error;
      }
      if (!res.data?.length) throw new Error("You don't have permission to change tags in this workspace.");
      return clean;
    },
    onSuccess: () => invalidateTagQueries(qc, workspaceId),
  });
}

export function useDeleteTag(workspaceId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      // Tag links are removed by the database (ON DELETE CASCADE); subscribers are untouched.
      const { data, error } = await supabase
        .from("tags")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspaceId!)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("You don't have permission to delete this tag.");
    },
    onSuccess: () => invalidateTagQueries(qc, workspaceId),
  });
}

/** Sets a subscriber's tags to exactly `tagIds` (adds missing, removes unselected). */
export function useSetSubscriberTags(workspaceId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ subscriberId, current, next }: { subscriberId: string; current: string[]; next: string[] }) => {
      const add = next.filter((id) => !current.includes(id));
      const remove = current.filter((id) => !next.includes(id));
      if (add.length) {
        const { error } = await supabase
          .from("subscriber_tags")
          .upsert(add.map((tag_id) => ({ subscriber_id: subscriberId, tag_id })), {
            onConflict: "subscriber_id,tag_id",
            ignoreDuplicates: true,
          });
        if (error) throw error;
      }
      if (remove.length) {
        const { error } = await supabase
          .from("subscriber_tags")
          .delete()
          .eq("subscriber_id", subscriberId)
          .in("tag_id", remove);
        if (error) throw error;
      }
    },
    onSuccess: () => invalidateTagQueries(qc, workspaceId),
  });
}
