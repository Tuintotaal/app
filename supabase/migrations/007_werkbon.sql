-- Hovenier-app: fase 3, deel 1 — werkbon (registraties per project)
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.
-- De werkbon van een project = alle registraties die nog niet gefactureerd zijn.
-- Soorten: werkuren (begin/eind/pauze, per kwartier), artikel en materieel (aantal × prijs).
-- Job: onderhoud, aanleg (volgens offerte) of meerwerk.

-- =========================================================
-- Uurtarieven: welke artikelen uit de prijslijst de uurtarieven zijn
-- =========================================================
alter table public.bedrijf
  add column uurtarief_onderhoud_id uuid references public.prijsitems (id) on delete set null,
  add column uurtarief_aanleg_id uuid references public.prijsitems (id) on delete set null;

update public.bedrijf set
  uurtarief_onderhoud_id = (select id from public.prijsitems where naam = 'Uurtarief onderhoud' order by aangemaakt_op limit 1),
  uurtarief_aanleg_id = (select id from public.prijsitems where naam = 'Uurtarief aanleg' order by aangemaakt_op limit 1)
where id = 1;

-- =========================================================
-- Registraties
-- =========================================================
create table public.registraties (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projecten (id) on delete restrict,
  datum date not null,
  soort text not null check (soort in ('werkuren', 'artikel', 'materieel')),
  job text not null check (job in ('onderhoud', 'aanleg', 'meerwerk')),

  -- Werkuren (alleen bij soort werkuren), altijd op hele kwartieren
  begintijd time,
  eindtijd time,
  pauze_minuten integer not null default 0 check (pauze_minuten >= 0),
  minuten integer generated always as (
    case when soort = 'werkuren'
      then (extract(epoch from (eindtijd - begintijd)) / 60)::integer - pauze_minuten
    end
  ) stored,

  -- Wat en hoeveel (bij werkuren: het uurtarief; prijzen excl. btw, gekopieerd bij vastleggen)
  prijsitem_id uuid references public.prijsitems (id) on delete set null,
  omschrijving text not null check (length(trim(omschrijving)) > 0),
  aantal numeric(12, 3),
  eenheid text,
  prijs numeric(12, 2),
  btw integer check (btw in (0, 9, 21)),

  notitie text,
  medewerker_id uuid default auth.uid() references auth.users (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'gefactureerd')),
  aangemaakt_op timestamptz not null default now(),
  bijgewerkt_op timestamptz not null default now(),

  constraint werkuren_op_kwartieren check (
    soort <> 'werkuren' or (
      begintijd is not null and eindtijd is not null
      and eindtijd > begintijd
      and extract(second from begintijd) = 0 and extract(second from eindtijd) = 0
      and extract(minute from begintijd)::integer % 15 = 0
      and extract(minute from eindtijd)::integer % 15 = 0
      and pauze_minuten % 15 = 0
      and extract(epoch from (eindtijd - begintijd)) / 60 > pauze_minuten
    )
  ),
  constraint artikel_compleet check (
    soort = 'werkuren' or (aantal is not null and aantal <> 0 and eenheid is not null and prijs is not null and btw is not null)
  )
);

create index registraties_project_datum on public.registraties (project_id, datum desc);
create index registraties_datum on public.registraties (datum);

create trigger registraties_bijgewerkt_op
  before update on public.registraties
  for each row execute function public.zet_bijgewerkt_op();

-- Gefactureerde registraties liggen vast.
create function public.registratie_vast_na_factuur()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'gefactureerd' then
    raise exception 'Deze registratie is al gefactureerd en kan niet meer worden gewijzigd';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger registraties_vast_na_factuur
  before update or delete on public.registraties
  for each row execute function public.registratie_vast_na_factuur();

-- Voorlopig alleen de eigenaar (medewerkers krijgen later eigen uren zonder prijzen).
alter table public.registraties enable row level security;
revoke all on public.registraties from anon;
grant select, insert, update, delete on public.registraties to authenticated;

create policy "Eigenaar: registraties beheren"
  on public.registraties for all to authenticated
  using ((select public.is_eigenaar()))
  with check ((select public.is_eigenaar()));

-- Controle: uurtarieven gekoppeld (beide 1) en tabel aanwezig.
select
  (select count(*) from public.bedrijf where uurtarief_onderhoud_id is not null) as uurtarief_onderhoud,
  (select count(*) from public.bedrijf where uurtarief_aanleg_id is not null) as uurtarief_aanleg,
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'registraties') as registraties;
