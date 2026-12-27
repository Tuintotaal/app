-- Hovenier-app: fase 5 — to do's (los of per project, optioneel met datum).
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  tekst text not null check (length(trim(tekst)) > 0),
  project_id uuid references public.projecten (id) on delete cascade,
  datum date,
  klaar boolean not null default false,
  klaar_op timestamptz,
  aangemaakt_op timestamptz not null default now()
);

create index if not exists todos_project_id on public.todos (project_id);
create index if not exists todos_open on public.todos (klaar, datum);

alter table public.todos enable row level security;
revoke all on public.todos from anon;
grant select, insert, update, delete on public.todos to authenticated;

drop policy if exists "Ingelogd: to do's lezen" on public.todos;
create policy "Ingelogd: to do's lezen"
  on public.todos for select to authenticated
  using (true);

drop policy if exists "Eigenaar: to do's beheren" on public.todos;
create policy "Eigenaar: to do's beheren"
  on public.todos for all to authenticated
  using ((select public.is_eigenaar()))
  with check ((select public.is_eigenaar()));

-- Controle: hoort 1 te geven.
select count(*) as todotabel from information_schema.tables where table_schema = 'public' and table_name = 'todos';
