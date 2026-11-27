DROP POLICY "Authenticated users can view categories" ON public.maintenance_categories;
CREATE POLICY "Signed-in users can view categories" ON public.maintenance_categories FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
DROP POLICY "All authenticated users can view achievements" ON public.achievements;
CREATE POLICY "Signed-in users can view achievements" ON public.achievements FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
DROP POLICY "Authenticated users can upload maintenance photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload maintenance photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'maintenance' AND owner_id = (select auth.uid()::text));
DROP POLICY "Authenticated can upload order request photos" ON storage.objects;
CREATE POLICY "Authenticated can upload order request photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'order-library' AND (storage.foldername(name))[1] = 'order-requests' AND owner_id = (select auth.uid()::text));