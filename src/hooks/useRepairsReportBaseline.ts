import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const REPAIRS_REPORT_KIND = "repairs_family";

export function useRepairsReportBaseline(userId: string | null | undefined) {
  const query = useQuery({
    queryKey: ["repair-report-baseline", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from("report_baselines" as any)
        .select("baseline_at, set_by").eq("kind", REPAIRS_REPORT_KIND).maybeSingle();
      if (error) throw error;
      const row = data as unknown as { baseline_at: string; set_by: string | null } | null;
      if (!row) return null;
      const person = row.set_by ? await supabase.from("profiles").select("full_name").eq("id", row.set_by).maybeSingle() : null;
      return { ...row, set_by_name: person?.data?.full_name ?? null };
    },
  });
  const setBaseline = async (at?: string) => {
    const { error } = await (supabase.rpc as any)("set_report_baseline", {
      _kind: REPAIRS_REPORT_KIND,
      ...(at ? { _at: at } : {}),
    });
    if (error) throw error;
    await query.refetch();
  };
  return { ...query, setBaseline };
}