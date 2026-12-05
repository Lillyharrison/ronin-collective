import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { usePermissions } from '@/hooks/usePermissions';
import { type HouseRequest, type RequestLibraryItem } from './logic';
export const REQUEST_COLUMNS = 'id,name,category,quantity,notes,property_id,created_by,library_item_id,photo_url,urgent,status,order_id,created_at,ordered_at,received_at,received_by,batch_id,sent_at';
export const REQUEST_ORDER_COLUMNS = 'id,title,description,property_id,status,expected_delivery,delivered_at,carrier,tracking_number,tracking_url,packing_list,notes,created_at,assigned_to,property:properties(name),assignee:profiles!orders_assigned_to_fkey(full_name)';
export function useHouseRequests(house: string | null, management = false, stage: 'requested' | 'ordered' | 'received' = 'requested') {
  const { userId } = usePermissions(); const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['house-requests', userId, management ? `queue-${stage}` : house], enabled: !!userId && (management || !!house),
    queryFn: async () => {
      // Page through the bounded active list; received history is just seven days.
      const rows: HouseRequest[] = [];
      const since = new Date(Date.now() - 7 * 86400000).toISOString();
      for (let from = 0; ; from += 100) {
        let q = supabase.from('shopping_list_items').select(REQUEST_COLUMNS);
        if (house) q = q.eq('property_id', house);
        q = management ? (stage === 'received' ? q.eq('status', 'received').gte('received_at', new Date(Date.now() - 30 * 86400000).toISOString()) : q.eq('status', stage)) : q.or(`and(status.eq.draft,created_by.eq.${userId}),status.in.(requested,ordered),and(status.eq.received,received_at.gte.${since})`);
        const { data, error } = await q.order('created_at').order('id').range(from, from + 99);
        if (error) throw error;
        rows.push(...((data ?? []) as HouseRequest[]));
        if ((data?.length ?? 0) < 100) break;
      }
      const people = [...new Set(rows.map(r => r.created_by).filter((v): v is string => !!v))];
      const { data: names, error } = people.length ? await supabase.from('profiles').select('id,full_name').in('id', people).limit(people.length) : { data: [], error: null };
      if (error) throw error;
      return { rows, names: new Map((names ?? []).map(p => [p.id, p.full_name])) };
    },
  });
  const badges = useQuery({ queryKey: ['request-counts', userId, house, management], enabled: !!userId && (management || !!house), queryFn: async () => {
    const counts = await Promise.all(['draft','requested','ordered'].map(async status => {
      if (management && status === 'draft') return 0;
      let q = supabase.from('shopping_list_items').select('id', { count: 'exact', head: true }).eq('status', status);
      if (house) q = q.eq('property_id', house);
      if (status === 'draft') q = q.eq('created_by',userId);
      const { count, error } = await q; if (error) throw error; return count ?? 0;
    })); return { draft: counts[0], requested: counts[1], ordered: counts[2], way: counts[1]+counts[2] };
  }});
  const refresh = async () => { await Promise.all([qc.invalidateQueries({ queryKey: ['house-requests'] }), qc.invalidateQueries({ queryKey: ['request-counts'] }), qc.invalidateQueries({ queryKey: ['request-orders'] })]); };
  useEffect(() => {
    if (!userId) return;
    const ch = supabase.channel(`house-requests-${crypto.randomUUID()}`).on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_list_items' }, () => { void refresh(); }).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [userId, house, management]);
  return { ...query, rows: query.data?.rows ?? [], names: query.data?.names ?? new Map<string,string|null>(), counts: badges.data ?? { draft: 0, requested: 0, ordered: 0, way: 0 }, refresh };
}
export function useRequestLibrary(userId: string | null) {
  return useQuery({ queryKey: ['request-library', userId], enabled: !!userId, queryFn: async () => {
    const rows: RequestLibraryItem[] = [];
    for (let from = 0; ; from += 100) {
      const { data, error } = await supabase.from('order_library_items').select('id,name,category,image_url,size,default_quantity,notes,property_ids,not_available_in_uk,send_on_plane').neq('status', 'no_longer_preferred').order('name').order('id').range(from, from + 99);
      if (error) throw error; rows.push(...(data ?? [])); if ((data?.length ?? 0) < 100) break;
    } return rows;
  }});
}

/** Minimal, caller-scoped lookups for the PA ordered badges. */
export function useRequestPlaneFlags(rows: HouseRequest[]) {
  const { userId } = usePermissions();
  const itemIds = [...new Set(rows.flatMap(r => r.library_item_id ? [r.library_item_id] : []))].sort();
  const houseIds = [...new Set(rows.map(r => r.property_id))].sort();
  const library = useQuery({ queryKey: ['request-plane-library', userId, itemIds], enabled: !!userId && itemIds.length > 0, queryFn: async () => {
    const items: { id: string; send_on_plane: boolean }[] = [];
    for (let from = 0; from < itemIds.length; from += 100) {
      const ids = itemIds.slice(from, from + 100);
      const { data, error } = await supabase.from('order_library_items').select('id,send_on_plane').in('id', ids).limit(ids.length);
      if (error) throw error; items.push(...(data ?? []));
    }
    return new Map(items.map(i => [i.id, i]));
  } });
  const countries = useQuery({ queryKey: ['request-property-countries', userId, houseIds], enabled: !!userId && houseIds.length > 0, staleTime: 300_000, queryFn: async () => {
    const { data, error } = await supabase.from('properties').select('id,country').in('id', houseIds).limit(houseIds.length);
    if (error) throw error; return new Map((data ?? []).map(p => [p.id, p.country]));
  } });
  return { library: library.data, countries: countries.data };
}
