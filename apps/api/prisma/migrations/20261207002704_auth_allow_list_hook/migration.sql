-- Supabase Auth "Before User Created" hook: only emails present in admin data may sign up
-- (Contact for students, Teacher for teachers). CLAUDE.md "Sign-in", test T13.
-- After this migration: Dashboard > Authentication > Hooks > Before User Created >
-- Postgres function public.hook_before_user_created (docs/SETUP.md).
--
-- SECURITY DEFINER (owned by the migration role) so supabase_auth_admin can run this one
-- yes/no check without being able to read the Contact or Teacher tables, which keep RLS on
-- and no grants. search_path is empty, so every name is schema-qualified.
CREATE OR REPLACE FUNCTION public.hook_before_user_created(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  candidate text := lower(btrim(event -> 'user' ->> 'email'));
BEGIN
  IF candidate IS NOT NULL AND candidate <> '' AND (
       EXISTS (SELECT 1 FROM public."Contact" c WHERE c.email = candidate)
    OR EXISTS (SELECT 1 FROM public."Teacher" t WHERE t.email = candidate)
  ) THEN
    RETURN '{}'::jsonb;
  END IF;

  -- Same message for every refusal; it never says which list was checked.
  RETURN jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'This account cannot sign in to Skolar. Use the email your college has on file.'
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.hook_before_user_created(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) TO supabase_auth_admin;
