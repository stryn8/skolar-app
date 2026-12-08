-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "actorAdminId" UUID;

-- CreateTable
CREATE TABLE "Admin" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "authUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Admin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Admin_email_key" ON "Admin"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Admin_authUserId_key" ON "Admin"("authUserId");

-- CreateIndex
CREATE INDEX "AuditLog_actorAdminId_createdAt_idx" ON "AuditLog"("actorAdminId", "createdAt");

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorAdminId_fkey" FOREIGN KEY ("actorAdminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Emails are stored lower-case, like Contact and Teacher.
ALTER TABLE "Admin" ADD CONSTRAINT "Admin_email_lower" CHECK (email = lower(email));

-- Row level security, no policies, no grants: the Supabase Data API cannot touch it.
ALTER TABLE public."Admin" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."Admin" FROM anon, authenticated;

-- The sign-in allow-list hook now also lets admin emails through (Contact, Teacher, Admin).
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
    OR EXISTS (SELECT 1 FROM public."Admin" a WHERE a.email = candidate)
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
