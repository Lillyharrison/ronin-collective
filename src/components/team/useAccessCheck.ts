import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AccessFinding, AccessOverview } from "./accessCheckLogic";

export function useAccessCheck(caller: string | null, master: boolean) {
  const client = useQueryClient();
  const key = ["access-check", caller];
  const people = useQuery({ queryKey: [...key, "people"], enabled: master && !!caller, retry: false, refetchOnWindowFocus: false, queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_access_overview");
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Invalid people list");
    return data as unknown as AccessOverview[];
  } });
  const findings = useQuery({ queryKey: [...key, "findings"], enabled: master && !!caller, queryFn: async () => {
    const { data, error } = await supabase.from("access_scan_findings").select("id, person_id, person_name, rule, detail, status").eq("status", "open").order("last_seen", { ascending: false }).limit(100);
    if (error) throw error;
    return data as AccessFinding[];
  } });
  const dismiss = useMutation({ mutationFn: async (id: string) => {
    if (!master || !caller) throw new Error("Master admin only");
    const { data, error } = await supabase.from("access_scan_findings").update({ status: "dismissed" }).eq("id", id).eq("status", "open").select("id").single();
    if (error || !data) throw error || new Error("Finding was not dismissed");
  }, onSuccess: () => client.invalidateQueries({ queryKey: [...key, "findings"] }) });
  return { people, findings, dismiss };
}
