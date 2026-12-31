-- À exécuter dans le SQL Editor du projet Preview après les migrations.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM fraudes_infra.preview_target WHERE singleton) THEN
    RAISE EXCEPTION 'Le marqueur Supabase Preview manque.';
  END IF;
END
$$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC, fraudes_preview_app;
GRANT USAGE ON SCHEMA public TO fraudes_preview_app;

REVOKE ALL PRIVILEGES ON TABLE
  public."user", public.session, public.account, public.verification, public."rateLimit",
  public.profiles, public.roles, public.permissions,
  public.user_roles, public.role_permissions, public.user_permissions,
  public.events, public.event_user_roles, public.event_user_permissions,
  public.quiz_shows, public.quiz_actions, public.quiz_media
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public."user", public.session, public.account, public.verification, public."rateLimit",
  public.profiles, public.roles, public.permissions,
  public.user_roles, public.role_permissions, public.user_permissions,
  public.events, public.event_user_roles, public.event_user_permissions
TO fraudes_preview_app;

REVOKE ALL PRIVILEGES ON TABLE public.quiz_shows, public.quiz_actions, public.quiz_media FROM fraudes_preview_app;
GRANT SELECT, INSERT, UPDATE ON TABLE public.quiz_shows TO fraudes_preview_app;
GRANT SELECT, INSERT ON TABLE public.quiz_actions, public.quiz_media TO fraudes_preview_app;

COMMIT;
