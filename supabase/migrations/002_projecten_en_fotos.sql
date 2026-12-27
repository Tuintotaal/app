-- Hovenier-app: fase 1, deel 2 — projecten en projectfoto's
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.

-- =========================================================
-- Nummerreeksen: doorlopende nummers per soort en jaar
-- (projecten nu; later ook offertes en facturen)
-- =========================================================
create table public.nummerreeksen (
  soort text not null,
  jaar integer not null,
  laatste integer not null,
  primary key (soort, jaar)
);

alter table public.nummerreeksen enable row level security;
revoke all on public.nummerreeksen from anon, authenticated;

-- Geeft het volgende volgnummer voor een soort in een jaar (1, 2, 3, ...).
create function public.volgend_nummer(p_soort text, p_jaar integer)
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.nummerreeksen (soort, jaar, laatste)
  values (p_soort, p_jaar, 1)
  on conflict (soort, jaar) do update set laatste = public.nummerreeksen.laatste + 1
  returning laatste;
$$;

revoke execute on function public.volgend_nummer(text, integer) from public, anon, authenticated;

-- =========================================================
-- Projecten
-- =========================================================
create table public.projecten (
  id uuid primary key default gen_random_uuid(),
  projectnummer text not null unique,
  klant_id uuid not null references public.klanten (id) on delete restrict,
  naam text not null check (length(trim(naam)) > 0),
  soort text not null check (soort in ('onderhoud', 'aanleg')),
  adres text,
  postcode text,
  plaats text,
  status text not null default 'lopend' check (status in ('lopend', 'afgerond')),
  startdatum date,
  favoriet boolean not null default false,
  notities text,
  aangemaakt_op timestamptz not null default now(),
  bijgewerkt_op timestamptz not null default now()
);

create index projecten_klant_id on public.projecten (klant_id);

-- Projectnummer automatisch: 2026-001, 2026-002, ...
create function public.zet_projectnummer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jaar integer := extract(year from (now() at time zone 'Europe/Amsterdam'))::integer;
begin
  new.projectnummer := v_jaar || '-' || lpad(public.volgend_nummer('project', v_jaar)::text, 3, '0');
  return new;
end;
$$;

create trigger projecten_projectnummer
  before insert on public.projecten
  for each row execute function public.zet_projectnummer();

create trigger projecten_bijgewerkt_op
  before update on public.projecten
  for each row execute function public.zet_bijgewerkt_op();

-- Projectnummer kan na aanmaken niet meer veranderen.
create function public.projectnummer_vast()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.projectnummer := old.projectnummer;
  return new;
end;
$$;

create trigger projecten_projectnummer_vast
  before update on public.projecten
  for each row execute function public.projectnummer_vast();

alter table public.projecten enable row level security;
revoke all on public.projecten from anon;
grant select, insert, update, delete on public.projecten to authenticated;

create policy "Ingelogd: projecten lezen"
  on public.projecten for select to authenticated
  using (true);

create policy "Eigenaar: projecten toevoegen"
  on public.projecten for insert to authenticated
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: projecten wijzigen"
  on public.projecten for update to authenticated
  using ((select public.is_eigenaar()))
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: projecten verwijderen"
  on public.projecten for delete to authenticated
  using ((select public.is_eigenaar()));

-- =========================================================
-- Projectfoto's
-- =========================================================
create table public.projectfotos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projecten (id) on delete cascade,
  pad text not null unique,
  gemaakt_door uuid default auth.uid() references auth.users (id) on delete set null,
  aangemaakt_op timestamptz not null default now()
);

create index projectfotos_project_id on public.projectfotos (project_id);

alter table public.projectfotos enable row level security;
revoke all on public.projectfotos from anon;
grant select, insert, delete on public.projectfotos to authenticated;

-- Iedereen die is ingelogd mag foto's zien en toevoegen (ook medewerkers op locatie).
create policy "Ingelogd: foto's lezen"
  on public.projectfotos for select to authenticated
  using (true);

create policy "Ingelogd: foto's toevoegen"
  on public.projectfotos for insert to authenticated
  with check (gemaakt_door = (select auth.uid()));

create policy "Eigenaar: foto's verwijderen"
  on public.projectfotos for delete to authenticated
  using ((select public.is_eigenaar()));

-- Privé opslagmap voor de foto's (max. 5 MB per foto, alleen JPEG/WebP).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('projectfotos', 'projectfotos', false, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "Ingelogd: projectfoto's bekijken"
  on storage.objects for select to authenticated
  using (bucket_id = 'projectfotos');

create policy "Ingelogd: projectfoto's uploaden"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'projectfotos');

create policy "Eigenaar: projectfoto's verwijderen"
  on storage.objects for delete to authenticated
  using (bucket_id = 'projectfotos' and (select public.is_eigenaar()));
