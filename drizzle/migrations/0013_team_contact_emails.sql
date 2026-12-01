CREATE OR REPLACE FUNCTION public.team_contact_emails(_ids uuid[])
RETURNS TABLE(id uuid, email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT u.id, u.email::text
  FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  WHERE u.id = ANY(_ids)
    AND auth.uid() IS NOT NULL
    AND p.is_archived = false
    AND (p.is_draft = false OR public.has_role(auth.uid(),'master_admin') OR public.has_role(auth.uid(),'admin'))
    AND (public.has_role(auth.uid(),'master_admin') OR public.can_see_section(auth.uid(),'meet-team'))
  LIMIT 500;
$$;
REVOKE ALL ON FUNCTION public.team_contact_emails(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_contact_emails(uuid[]) TO authenticated;