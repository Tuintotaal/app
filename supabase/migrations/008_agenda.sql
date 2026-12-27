-- Hovenier-app: fase 3, deel 2 — agenda
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.
-- Een afspraak is een dag (en eventueel een tijd) bij een project of, als er nog geen project is, bij een klant.

create table public.afspraken (
  id uuid primary key default gen_random_uuid(),
  datum date not null,
  begintijd time check (begintijd is null or (extract(minute from begintijd)::integer % 15 = 0 and extract(second from begintijd) = 0)),
  project_id uuid references public.projecten (id) on delete cascade,
  klant_id uuid references public.klanten (id) on delete cascade,
  notitie text,
  aangemaakt_op timestamptz not null default now(),
  bijgewerkt_op timestamptz not null default now(),
  constraint afspraak_heeft_project_of_klant check (project_id is not null or klant_id is not null)
);

create index afspraken_datum on public.afspraken (datum);
create index afspraken_project_id on public.afspraken (project_id);
create index afspraken_klant_id on public.afspraken (klant_id);

create trigger afspraken_bijgewerkt_op
  before update on public.afspraken
  for each row execute function public.zet_bijgewerkt_op();

alter table public.afspraken enable row level security;
revoke all on public.afspraken from anon;
grant select, insert, update, delete on public.afspraken to authenticated;

-- Iedereen die is ingelogd mag de agenda zien (ook medewerkers later); alleen de eigenaar plant in.
create policy "Ingelogd: agenda lezen"
  on public.afspraken for select to authenticated
  using (true);

create policy "Eigenaar: afspraken toevoegen"
  on public.afspraken for insert to authenticated
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: afspraken wijzigen"
  on public.afspraken for update to authenticated
  using ((select public.is_eigenaar()))
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: afspraken verwijderen"
  on public.afspraken for delete to authenticated
  using ((select public.is_eigenaar()));

-- Controle
select count(*) as agendatabel from information_schema.tables
where table_schema = 'public' and table_name = 'afspraken';
