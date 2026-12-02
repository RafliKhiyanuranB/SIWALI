-- Migration 004: Revoke EXECUTE on SECURITY DEFINER trigger functions & optimize RLS initplan

REVOKE EXECUTE ON FUNCTION
  public.guard_profile_role(),
  public.guard_application_fields(),
  public.handle_new_user()
FROM PUBLIC, anon, authenticated;

ALTER POLICY notif_insert ON public.notifications
  WITH CHECK (
    (SELECT private.is_staff())
    OR ((SELECT auth.uid()) = user_id AND (SELECT current_setting('app.in_bpmn_rpc', true)) = '1')
  );

ALTER POLICY events_insert ON public.process_events
  WITH CHECK (
    (SELECT private.is_staff())
    OR (SELECT current_setting('app.in_bpmn_rpc', true)) = '1'
  );
