-- Tenants (organizations/vendors)
CREATE TABLE IF NOT EXISTS public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  logo text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Profiles (extends auth.users, links user to tenant)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  display_name text,
  role text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Submissions (per tenant)
CREATE TABLE IF NOT EXISTS public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  filename text NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL CHECK (status IN ('PASS', 'FAIL', 'WARN')),
  score int NOT NULL CHECK (score >= 0 AND score <= 100),
  summary_json jsonb,
  rows_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_submissions_tenant_submitted ON public.submissions(tenant_id, submitted_at DESC);

-- Rule config (per tenant, per rule)
CREATE TABLE IF NOT EXISTS public.rule_config (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  rule_id text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (tenant_id, rule_id)
);

-- Helper: current user's tenant_id
CREATE OR REPLACE FUNCTION public.current_user_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
$$;

-- RLS
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rule_config ENABLE ROW LEVEL SECURITY;

-- Tenants: users can only read their own tenant
CREATE POLICY "Users can read own tenant"
  ON public.tenants FOR SELECT
  USING (id = public.current_user_tenant_id());

-- Tenants: allow read for sign-up (unauthenticated users need to list tenants)
-- So we allow public read on tenants for signup dropdown; optionally restrict later.
CREATE POLICY "Anyone can read tenants for signup"
  ON public.tenants FOR SELECT
  USING (true);

-- Profiles: users can read/update own profile
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

-- Submissions: tenant-scoped
CREATE POLICY "Users can read own tenant submissions"
  ON public.submissions FOR SELECT
  USING (tenant_id = public.current_user_tenant_id());

CREATE POLICY "Users can insert own tenant submissions"
  ON public.submissions FOR INSERT
  WITH CHECK (tenant_id = public.current_user_tenant_id());

-- Rule config: tenant-scoped
CREATE POLICY "Users can read own tenant rule_config"
  ON public.rule_config FOR SELECT
  USING (tenant_id = public.current_user_tenant_id());

CREATE POLICY "Users can insert own tenant rule_config"
  ON public.rule_config FOR INSERT
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "Users can update own tenant rule_config"
  ON public.rule_config FOR UPDATE
  USING (tenant_id = public.current_user_tenant_id());

-- Trigger: create profile on signup (tenant_id set by app after signup or at signup)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, tenant_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    (NEW.raw_user_meta_data->>'tenant_id')::uuid
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Seed tenants (MVP)
INSERT INTO public.tenants (id, name, logo)
VALUES
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'Acme Defense Corp', 'ADC'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'Cyberdyne Logistics', 'CYB')
ON CONFLICT (id) DO NOTHING;
