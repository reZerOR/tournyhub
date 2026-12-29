-- Supabase serves every table in "public" through its Data API, and the browser
-- bundle carries the key for the "anon" role. The project defaults granted that
-- role full access, so anyone could read and change every table directly,
-- bypassing the application's authorization.
--
-- TournyHub reads and writes only through the server, which connects as
-- "postgres": the owner of these tables, whom row level security does not
-- restrict. The API roles therefore need nothing here. Realtime uses public
-- Broadcast, which reads no table in this schema.
--
-- Two independent locks: no privileges, and row level security with no policy,
-- which denies every row even if a privilege is granted again by mistake.

do $$
declare
  table_name text;
begin
  -- Enabling row level security briefly takes an exclusive lock on each table.
  -- Give up rather than queue behind, and block, a Live Auction.
  perform set_config('lock_timeout', '5s', true);

  for table_name in
    select c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind in ('r', 'p')
       and not c.relrowsecurity
     order by c.relname
  loop
    execute format(
      'alter table public.%I enable row level security',
      table_name
    );
  end loop;
end
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

-- Tables added by later migrations start without API access. Each must still
-- enable row level security itself; tests/database/data-api-lock.test.ts fails
-- when one does not.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;
