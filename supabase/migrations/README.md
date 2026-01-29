# Supabase migrations

Run the SQL in your Supabase project to create tables, RLS, and seed data.

1. Open your [Supabase Dashboard](https://supabase.com/dashboard) → your project → **SQL Editor**.
2. Copy the contents of `20250128000000_initial_schema.sql` and run it.

Or, if you use the Supabase CLI linked to this project:

```bash
supabase db push
```

After running, the database will have:

- **tenants** – Organizations (vendors); two rows seeded: Acme Defense Corp, Cyberdyne Logistics.
- **profiles** – User profile and `tenant_id`; created automatically on sign-up via trigger.
- **submissions** – Submission history per tenant.
- **rule_config** – Per-tenant rule toggles.

Row Level Security ensures users only see and write their tenant’s data.
