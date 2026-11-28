import type { AcknowledgementFields } from "@/lib/entryAcknowledgement";
import { ENTRY_ACK_CHANGED } from "@/lib/entryAcknowledgement";
import { useState, useEffect, useCallback, useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import { enqueue } from "@/lib/offlineDB";
import { OfflineSyncContext } from "@/hooks/useOfflineSync";
import { toast } from "sonner";

export type IssuePriority = "urgent" | "high" | "medium" | "low";
export type IssueStatus = "reported" | "under_investigation" | "approved" | "scheduled" | "in_progress" | "resolved" | "archived";

export interface MaintenanceIssue extends AcknowledgementFields {
  id: string;
  title: string;
  description: string | null;
  progress_note?: string | null;
  progress_note_at?: string | null;
  progress_note_by?: string | null;
  progress_note_by_name?: string;
  category: string;
  priority: IssuePriority;
  status: IssueStatus;
  property_id: string | null;
  location_detail: string | null;
  reported_by: string;
  assigned_to: string | null;
  photo_url: string | null;
  photo_urls?: string[];
  close_out_photo_url: string | null;
  scheduled_date: string | null;
  resolved_at: string | null;
  source: string;
  related_issue_id: string | null;
  is_draft: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  // Joined
  property_name?: string;
  reporter_name?: string;
  assignee_name?: string;
  assignee_avatar?: string;
  related_issue_title?: string;
}

export interface MaintenanceCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
  is_custom: boolean;
}

// How many issues to load per page
const PAGE_SIZE = 50;

export interface MaintenanceFilters {
  search?: string;
  category?: string;
  priority?: string;
  property?: string;
}

export function useMaintenanceIssues(filterPropertyIds?: string[], filters?: MaintenanceFilters) {
  const [issues, setIssues] = useState<MaintenanceIssue[]>([]);
  const [categories, setCategories] = useState<MaintenanceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(0);
  const syncCtx = useContext(OfflineSyncContext);

  const fetchCategories = useCallback(async () => {
    const { data } = await supabase
      .from("maintenance_categories")
      .select("id, name, icon, color, is_custom, sort_order")
      .order("sort_order")
      .limit(200);
    if (data) setCategories(data as MaintenanceCategory[]);
  }, []);

  const fetchIssues = useCallback(async (pageIndex = 0) => {
    setLoading(true);

    if (filterPropertyIds && filterPropertyIds.length === 0) {
      setIssues([]);
      setHasMore(false);
      setPage(0);
      setLoading(false);
      return;
    }

    // Named columns only; include description so edit dialogs never overwrite existing notes with blank local state.
    const ISSUE_COLS = "id, title, description, progress_note, progress_note_at, progress_note_by, category, priority, status, property_id, location_detail, reported_by, assigned_to, photo_url, photo_urls, close_out_photo_url, scheduled_date, resolved_at, source, related_issue_id, is_draft, is_archived, created_at, updated_at, ack_required, acknowledged_at, acknowledged_by, acknowledged_note";

    // Build query with server-side property + filter params
    let query = supabase
      .from("maintenance_issues")
      .select(ISSUE_COLS)
      .order("created_at", { ascending: false })
      .range(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE - 1);

    if (filterPropertyIds && filterPropertyIds.length > 0) {
      query = query.in("property_id", filterPropertyIds);
    }
    // Server-side text search (title only — DB ilike is fast with index)
    if (filters?.search) {
      query = query.ilike("title", `%${filters.search}%`);
    }
    if (filters?.category) {
      query = query.eq("category", filters.category);
    }
    if (filters?.priority) {
      query = query.eq("priority", filters.priority);
    }
    if (filters?.property) {
      query = query.eq("property_id", filters.property);
    }

    const { data, error } = await query;

    if (error || !data) { setLoading(false); return; }

    setHasMore(data.length === PAGE_SIZE);

    // Gather related IDs for join
    const propertyIds = [...new Set(data.map(i => i.property_id).filter(Boolean))] as string[];
    const profileIds  = [...new Set([
      ...data.map(i => i.reported_by),
      ...data.map(i => i.assigned_to).filter(Boolean),
      ...data.map(i => i.progress_note_by).filter(Boolean),
    ])] as string[];
    const relatedIds  = [...new Set(data.map(i => i.related_issue_id).filter(Boolean))] as string[];

    const [propsRes, profilesRes, relatedRes] = await Promise.all([
      propertyIds.length ? supabase.from("properties").select("id, name").in("id", propertyIds) : Promise.resolve({ data: [] }),
      profileIds.length  ? supabase.from("profiles").select("id, full_name, avatar_url").in("id", profileIds) : Promise.resolve({ data: [] }),
      relatedIds.length  ? supabase.from("maintenance_issues").select("id, title").in("id", relatedIds) : Promise.resolve({ data: [] }),
    ]);

    const propMap:    Record<string, string> = {};
    const profileMap: Record<string, { name: string; avatar: string | null }> = {};
    const relMap:     Record<string, string> = {};

    (propsRes.data ?? []).forEach((p: { id: string; name: string }) => { propMap[p.id] = p.name; });
    (profilesRes.data ?? []).forEach((p: { id: string; full_name: string | null; avatar_url: string | null }) => {
      profileMap[p.id] = { name: p.full_name ?? "Unknown", avatar: p.avatar_url };
    });
    (relatedRes.data ?? []).forEach((r: { id: string; title: string }) => { relMap[r.id] = r.title; });

    const enriched: MaintenanceIssue[] = (data as unknown as MaintenanceIssue[]).map(issue => ({
      ...issue,
      property_name:        issue.property_id      ? propMap[issue.property_id]        : undefined,
      progress_note_by_name: issue.progress_note_by ? profileMap[issue.progress_note_by]?.name : undefined,
      reporter_name:        profileMap[issue.reported_by]?.name,
      assignee_name:        issue.assigned_to      ? profileMap[issue.assigned_to]?.name   : undefined,
      assignee_avatar:      issue.assigned_to      ? profileMap[issue.assigned_to]?.avatar ?? undefined : undefined,
      related_issue_title:  issue.related_issue_id ? relMap[issue.related_issue_id]    : undefined,
    }));

    setIssues(prev => pageIndex === 0 ? enriched : [...prev, ...enriched]);
    setPage(pageIndex);
    setLoading(false);
  }, [filterPropertyIds?.join(","), filters?.search, filters?.category, filters?.priority, filters?.property]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = useCallback(() => {
    if (!loading && hasMore) fetchIssues(page + 1);
  }, [loading, hasMore, page, fetchIssues]);

  useEffect(() => {
    fetchCategories();
    fetchIssues(0);
  }, [fetchCategories, fetchIssues]);

  useEffect(() => {
    const refresh = () => { void fetchIssues(0); };
    window.addEventListener(ENTRY_ACK_CHANGED, refresh);
    return () => window.removeEventListener(ENTRY_ACK_CHANGED, refresh);
  }, [fetchIssues]);

  const createIssue = async (payload: Omit<MaintenanceIssue, "id" | "created_at" | "updated_at" | "property_name" | "reporter_name" | "assignee_name" | "assignee_avatar" | "related_issue_title">) => {
    if (!navigator.onLine) {
      // Optimistic local insert with a temp id so the UI reflects it immediately
      const tempId = crypto.randomUUID();
      const optimistic: MaintenanceIssue = {
        ...payload,
        id: tempId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setIssues(prev => [optimistic, ...prev]);
      await enqueue("maintenance_issues", "insert", payload as unknown as Record<string, unknown>);
      syncCtx?.notifyQueued();
      return { data: optimistic, error: null };
    }
    const { data, error } = await supabase.from("maintenance_issues").insert(payload).select().single();
    if (!error) await fetchIssues(0);
    return { data, error };
  };

  const updateIssue = async (id: string, patch: Partial<MaintenanceIssue>) => {
    const allowedPatch: Partial<MaintenanceIssue> = {
      title: patch.title,
      description: patch.description,
      progress_note: patch.progress_note,
      category: patch.category,
      priority: patch.priority,
      status: patch.status,
      property_id: patch.property_id,
      location_detail: patch.location_detail,
      assigned_to: patch.assigned_to,
      photo_url: patch.photo_url,
      photo_urls: patch.photo_urls,
      close_out_photo_url: patch.close_out_photo_url,
      scheduled_date: patch.scheduled_date,
      resolved_at: patch.resolved_at,
      source: patch.source,
      related_issue_id: patch.related_issue_id,
      is_draft: patch.is_draft,
      is_archived: patch.is_archived,
    };
    Object.keys(allowedPatch).forEach((key) => {
      if (allowedPatch[key as keyof MaintenanceIssue] === undefined) delete allowedPatch[key as keyof MaintenanceIssue];
    });

    if (!navigator.onLine) {
      setIssues(prev => prev.map(issue => issue.id === id ? { ...issue, ...allowedPatch, updated_at: new Date().toISOString() } : issue));
      await enqueue("maintenance_issues", "update", allowedPatch as unknown as Record<string, unknown>, { id });
      syncCtx?.notifyQueued();
      toast.success("Repair changes queued to sync");
      return { error: null };
    }

    const { error } = await supabase.from("maintenance_issues").update(allowedPatch).eq("id", id);
    if (error) {
      toast.error("Repair changes were not saved");
    } else {
      toast.success("Repair changes saved");
      await fetchIssues(0);
    }
    return { error };
  };

  const deleteIssue = async (id: string) => {
    // Find the issue title so we can clean up related records
    const issue = issues.find(i => i.id === id);
    const issueTitle = issue?.title ?? "";

    // Cascade cleanup:
    // 1. calendar_events auto-generated from this issue (matched by title)
    // 2. AI-suggested draft tasks referencing this issue
    await Promise.all([
      supabase.from("calendar_events")
        .delete()
        .eq("calendar_source", "auto")
        .ilike("title", `%${issueTitle}%`),
      issueTitle
        ? supabase.from("tasks")
            .delete()
            .eq("is_draft", true)
            .eq("ai_suggested", true)
            .ilike("title_en", `%${issueTitle}%`)
        : Promise.resolve(),
    ]);

    const { error } = await supabase.from("maintenance_issues").delete().eq("id", id);
    if (!error) setIssues(prev => prev.filter(i => i.id !== id));
    return { error };
  };

  const addCategory = async (name: string, icon: string, color: string) => {
    const { error } = await supabase.from("maintenance_categories").insert({
      name, icon, color, is_custom: true, sort_order: categories.length + 1,
    });
    if (!error) await fetchCategories();
    return { error };
  };

  return { issues, categories, loading, hasMore, loadMore, fetchIssues: () => fetchIssues(0), createIssue, updateIssue, deleteIssue, addCategory };
}
