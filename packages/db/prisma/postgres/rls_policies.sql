-- PostgreSQL Row-Level Security (RLS) Policies for Multi-Tenant Isolation
-- Applied automatically in docker-compose Postgres init.
-- Application sets `SET LOCAL app.current_tenant_id = '<developerId>'` and `SET LOCAL app.current_role = '<role>'`.

ALTER TABLE IF EXISTS "Project" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "Building" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "Unit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "DeveloperDocument" ENABLE ROW LEVEL SECURITY;

-- Public buyers can read published projects; developers can only read/write their own tenant rows; admins read all.
CREATE POLICY project_tenant_isolation ON "Project"
  USING (
    "isPublished" = true
    OR current_setting('app.current_role', true) = 'ADMIN'
    OR "developerId" = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.current_role', true) = 'ADMIN'
    OR "developerId" = current_setting('app.current_tenant_id', true)
  );

CREATE POLICY developer_doc_isolation ON "DeveloperDocument"
  USING (
    current_setting('app.current_role', true) = 'ADMIN'
    OR "developerId" = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.current_role', true) = 'ADMIN'
    OR "developerId" = current_setting('app.current_tenant_id', true)
  );
