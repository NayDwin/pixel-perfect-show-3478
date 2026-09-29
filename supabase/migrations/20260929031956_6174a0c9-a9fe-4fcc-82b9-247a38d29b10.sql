ALTER TABLE public.subscribers ADD COLUMN IF NOT EXISTS custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TYPE public.bulk_job_status AS ENUM ('draft','queued','processing','completed','completed_with_errors','failed','cancelled');
CREATE TYPE public.bulk_recipient_status AS ENUM ('pending','processing','sent','failed');
CREATE TYPE public.template_type AS ENUM ('campaign','bulk','transactional');

CREATE TABLE public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tags TO authenticated;
GRANT ALL ON public.tags TO service_role;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.subscriber_tags (
  subscriber_id uuid NOT NULL REFERENCES public.subscribers(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (subscriber_id, tag_id)
);
GRANT SELECT, INSERT, DELETE ON public.subscriber_tags TO authenticated;
GRANT ALL ON public.subscriber_tags TO service_role;
ALTER TABLE public.subscriber_tags ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bulk_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  subject text NOT NULL DEFAULT '',
  body_template text NOT NULL DEFAULT '',
  status public.bulk_job_status NOT NULL DEFAULT 'draft',
  total_recipients integer NOT NULL DEFAULT 0,
  processed_count integer NOT NULL DEFAULT 0,
  success_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bulk_jobs TO authenticated;
GRANT ALL ON public.bulk_jobs TO service_role;
ALTER TABLE public.bulk_jobs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bulk_job_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bulk_job_id uuid NOT NULL REFERENCES public.bulk_jobs(id) ON DELETE CASCADE,
  email text NOT NULL,
  recipient_name text,
  personalization_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  status public.bulk_recipient_status NOT NULL DEFAULT 'pending',
  error_message text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bulk_job_recipients_job_idx ON public.bulk_job_recipients (bulk_job_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bulk_job_recipients TO authenticated;
GRANT ALL ON public.bulk_job_recipients TO service_role;
ALTER TABLE public.bulk_job_recipients ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bulk_job_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bulk_job_id uuid NOT NULL REFERENCES public.bulk_jobs(id) ON DELETE CASCADE,
  recipient_id uuid REFERENCES public.bulk_job_recipients(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  original_filename text NOT NULL,
  file_size bigint,
  mime_type text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bulk_job_files_job_idx ON public.bulk_job_files (bulk_job_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bulk_job_files TO authenticated;
GRANT ALL ON public.bulk_job_files TO service_role;
ALTER TABLE public.bulk_job_files ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  subject text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  type public.template_type NOT NULL DEFAULT 'campaign',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_templates TO authenticated;
GRANT ALL ON public.email_templates TO service_role;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER email_templates_updated_at BEFORE UPDATE ON public.email_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.automations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  trigger_type text NOT NULL DEFAULT 'manual',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.automations TO authenticated;
GRANT ALL ON public.automations TO service_role;
ALTER TABLE public.automations ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER automations_updated_at BEFORE UPDATE ON public.automations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.automation_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id uuid NOT NULL REFERENCES public.automations(id) ON DELETE CASCADE,
  step_order integer NOT NULL,
  step_type text NOT NULL,
  delay_minutes integer NOT NULL DEFAULT 0,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.automation_steps TO authenticated;
GRANT ALL ON public.automation_steps TO service_role;
ALTER TABLE public.automation_steps ENABLE ROW LEVEL SECURITY;

-- direct workspace tables
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tags','bulk_jobs','email_templates','automations'] LOOP
    EXECUTE format('CREATE POLICY "Members view %1$s" ON public.%1$I FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id, auth.uid()))', t);
    EXECUTE format('CREATE POLICY "Editors add %1$s" ON public.%1$I FOR INSERT TO authenticated WITH CHECK (public.has_workspace_role(workspace_id, auth.uid(), ARRAY[''owner'',''admin'',''editor'']::public.workspace_role[]))', t);
    EXECUTE format('CREATE POLICY "Editors update %1$s" ON public.%1$I FOR UPDATE TO authenticated USING (public.has_workspace_role(workspace_id, auth.uid(), ARRAY[''owner'',''admin'',''editor'']::public.workspace_role[])) WITH CHECK (public.has_workspace_role(workspace_id, auth.uid(), ARRAY[''owner'',''admin'',''editor'']::public.workspace_role[]))', t);
    EXECUTE format('CREATE POLICY "Editors delete %1$s" ON public.%1$I FOR DELETE TO authenticated USING (public.has_workspace_role(workspace_id, auth.uid(), ARRAY[''owner'',''admin'',''editor'']::public.workspace_role[]))', t);
  END LOOP;
END $$;

-- child tables via parent
CREATE POLICY "Members view subscriber tags" ON public.subscriber_tags FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.subscribers s WHERE s.id = subscriber_id AND public.is_workspace_member(s.workspace_id, auth.uid())));
CREATE POLICY "Editors add subscriber tags" ON public.subscriber_tags FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.subscribers s JOIN public.tags g ON g.id = tag_id AND g.workspace_id = s.workspace_id WHERE s.id = subscriber_id AND public.has_workspace_role(s.workspace_id, auth.uid(), ARRAY['owner','admin','editor']::public.workspace_role[])));
CREATE POLICY "Editors remove subscriber tags" ON public.subscriber_tags FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.subscribers s WHERE s.id = subscriber_id AND public.has_workspace_role(s.workspace_id, auth.uid(), ARRAY['owner','admin','editor']::public.workspace_role[])));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['bulk_job_recipients','bulk_job_files'] LOOP
    EXECUTE format('CREATE POLICY "Members view %1$s" ON public.%1$I FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.bulk_jobs j WHERE j.id = bulk_job_id AND public.is_workspace_member(j.workspace_id, auth.uid())))', t);
    EXECUTE format('CREATE POLICY "Editors add %1$s" ON public.%1$I FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.bulk_jobs j WHERE j.id = bulk_job_id AND public.has_workspace_role(j.workspace_id, auth.uid(), ARRAY[''owner'',''admin'',''editor'']::public.workspace_role[])))', t);
    EXECUTE format('CREATE POLICY "Editors update %1$s" ON public.%1$I FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.bulk_jobs j WHERE j.id = bulk_job_id AND public.has_workspace_role(j.workspace_id, auth.uid(), ARRAY[''owner'',''admin'',''editor'']::public.workspace_role[])))', t);
    EXECUTE format('CREATE POLICY "Editors delete %1$s" ON public.%1$I FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.bulk_jobs j WHERE j.id = bulk_job_id AND public.has_workspace_role(j.workspace_id, auth.uid(), ARRAY[''owner'',''admin'',''editor'']::public.workspace_role[])))', t);
  END LOOP;
END $$;

CREATE POLICY "Members view automation steps" ON public.automation_steps FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.automations a WHERE a.id = automation_id AND public.is_workspace_member(a.workspace_id, auth.uid())));
CREATE POLICY "Editors manage automation steps" ON public.automation_steps FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.automations a WHERE a.id = automation_id AND public.has_workspace_role(a.workspace_id, auth.uid(), ARRAY['owner','admin','editor']::public.workspace_role[]))) WITH CHECK (EXISTS (SELECT 1 FROM public.automations a WHERE a.id = automation_id AND public.has_workspace_role(a.workspace_id, auth.uid(), ARRAY['owner','admin','editor']::public.workspace_role[])));

-- private storage: path = <workspace_id>/<certificates|attachments|campaign-assets>/...
CREATE POLICY "Members read workspace files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'workspace-files' AND public.is_workspace_member(((storage.foldername(name))[1])::uuid, auth.uid()));
CREATE POLICY "Editors upload workspace files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'workspace-files' AND public.has_workspace_role(((storage.foldername(name))[1])::uuid, auth.uid(), ARRAY['owner','admin','editor']::public.workspace_role[]));
CREATE POLICY "Editors update workspace files" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'workspace-files' AND public.has_workspace_role(((storage.foldername(name))[1])::uuid, auth.uid(), ARRAY['owner','admin','editor']::public.workspace_role[]));
CREATE POLICY "Editors delete workspace files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'workspace-files' AND public.has_workspace_role(((storage.foldername(name))[1])::uuid, auth.uid(), ARRAY['owner','admin','editor']::public.workspace_role[]));