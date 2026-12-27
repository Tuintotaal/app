-- Hovenier-app: fase 4, deel 1 — facturen
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.
-- Wettelijk: factuurnummers lopen door zonder gaten; een opgeslagen factuur wijzigt of verdwijnt niet
-- (alleen de betaalstatus kan veranderen). Fouten herstel je met een creditfactuur.

-- Factuurnummers: FA + jaar + volgnummer (FA2027001, FA2027002, ...), per jaar opnieuw.
-- Al facturen in een ander programma gemaakt? Laat de teller dan verder tellen, bijv. na 2027012:
--   insert into public.nummerreeksen (soort, jaar, laatste) values ('factuur', 2027, 12);

-- =========================================================
-- Tabellen
-- =========================================================
create table public.facturen (
  id uuid primary key default gen_random_uuid(),
  factuurnummer text not null unique,
  klant_id uuid not null references public.klanten (id) on delete restrict,
  project_id uuid references public.projecten (id) on delete restrict,
  datum date not null,
  vervaldatum date not null,
  betreft text,
  status text not null default 'open' check (status in ('open', 'betaald')),
  betaald_op date,
  aangemaakt_op timestamptz not null default now()
);

create index facturen_klant_id on public.facturen (klant_id);
create index facturen_project_id on public.facturen (project_id);

create table public.factuurregels (
  id uuid primary key default gen_random_uuid(),
  factuur_id uuid not null references public.facturen (id) on delete restrict,
  volgorde integer not null,
  blok text,                       -- bijv. "Werkzaamheden", "Volgens offerte", "Meerwerk"
  omschrijving text not null check (length(trim(omschrijving)) > 0),
  aantal numeric(12, 3) not null,
  eenheid text,
  prijs numeric(12, 2) not null,
  btw integer not null check (btw in (0, 9, 21)),
  bedrag numeric(12, 2) generated always as (round(aantal * prijs, 2)) stored,
  offerte_id uuid references public.offertes (id) on delete restrict  -- regel die (een deel van) een offerte factureert
);

create index factuurregels_factuur_id on public.factuurregels (factuur_id);
create index factuurregels_offerte_id on public.factuurregels (offerte_id);

alter table public.registraties
  add column factuur_id uuid references public.facturen (id) on delete restrict;

-- =========================================================
-- Een opgeslagen factuur ligt vast
-- =========================================================
create function public.factuur_ligt_vast()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Een opgeslagen factuur kan niet worden verwijderd. Maak een creditfactuur.';
  end if;
  if (new.factuurnummer, new.klant_id, new.project_id, new.datum, new.vervaldatum, new.betreft)
     is distinct from
     (old.factuurnummer, old.klant_id, old.project_id, old.datum, old.vervaldatum, old.betreft) then
    raise exception 'Een opgeslagen factuur kan niet worden gewijzigd. Maak een creditfactuur.';
  end if;
  return new;
end;
$$;

create trigger facturen_vast
  before update or delete on public.facturen
  for each row execute function public.factuur_ligt_vast();

create function public.factuurregel_ligt_vast()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Factuurregels kunnen niet worden gewijzigd of verwijderd.';
end;
$$;

create trigger factuurregels_vast
  before update or delete on public.factuurregels
  for each row execute function public.factuurregel_ligt_vast();

-- =========================================================
-- Beveiliging: alleen de eigenaar; aanmaken uitsluitend via factuur_opslaan
-- =========================================================
alter table public.facturen enable row level security;
alter table public.factuurregels enable row level security;
revoke all on public.facturen, public.factuurregels from anon, authenticated;
grant select, update on public.facturen to authenticated;
grant select on public.factuurregels to authenticated;

create policy "Eigenaar: facturen lezen"
  on public.facturen for select to authenticated
  using ((select public.is_eigenaar()));

create policy "Eigenaar: betaalstatus wijzigen"
  on public.facturen for update to authenticated
  using ((select public.is_eigenaar()))
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: factuurregels lezen"
  on public.factuurregels for select to authenticated
  using ((select public.is_eigenaar()));

-- =========================================================
-- Factuur opslaan: nummer, kop, regels en registraties afsluiten in één keer.
-- Mislukt er iets, dan wordt niets opgeslagen en ook geen nummer verbruikt.
-- =========================================================
create function public.factuur_opslaan(p_kop jsonb, p_regels jsonb, p_registratie_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_datum date := (p_kop ->> 'datum')::date;
  v_jaar integer := extract(year from (p_kop ->> 'datum')::date)::integer;
  v_volgnummer integer;
  v_project uuid := nullif(p_kop ->> 'project_id', '')::uuid;
  v_aantal_afgesloten integer;
  rg jsonb;
  i integer := 0;
begin
  if not public.is_eigenaar() then
    raise exception 'Geen rechten om facturen te maken';
  end if;
  if jsonb_array_length(coalesce(p_regels, '[]'::jsonb)) = 0 then
    raise exception 'Een factuur moet minstens één regel hebben';
  end if;

  v_volgnummer := public.volgend_nummer('factuur', v_jaar);

  insert into public.facturen (factuurnummer, klant_id, project_id, datum, vervaldatum, betreft)
  values (
    'FA' || v_jaar::text || case when v_volgnummer < 1000 then lpad(v_volgnummer::text, 3, '0') else v_volgnummer::text end,
    (p_kop ->> 'klant_id')::uuid,
    v_project,
    v_datum,
    (p_kop ->> 'vervaldatum')::date,
    nullif(p_kop ->> 'betreft', '')
  )
  returning id into v_id;

  for rg in select value from jsonb_array_elements(p_regels) loop
    i := i + 1;
    insert into public.factuurregels (factuur_id, volgorde, blok, omschrijving, aantal, eenheid, prijs, btw, offerte_id)
    values (
      v_id, i,
      nullif(rg ->> 'blok', ''),
      rg ->> 'omschrijving',
      (rg ->> 'aantal')::numeric,
      nullif(rg ->> 'eenheid', ''),
      (rg ->> 'prijs')::numeric,
      (rg ->> 'btw')::integer,
      nullif(rg ->> 'offerte_id', '')::uuid
    );
  end loop;

  -- Registraties van de werkbon afsluiten (alleen open registraties van dit project).
  if coalesce(array_length(p_registratie_ids, 1), 0) > 0 then
    update public.registraties
    set status = 'gefactureerd', factuur_id = v_id
    where id = any (p_registratie_ids) and status = 'open' and project_id = v_project;
    get diagnostics v_aantal_afgesloten = row_count;
    if v_aantal_afgesloten <> array_length(p_registratie_ids, 1) then
      raise exception 'Een deel van de werkbon is intussen gewijzigd of al gefactureerd. Laad de pagina opnieuw.';
    end if;
  end if;

  return v_id;
end;
$$;

revoke execute on function public.factuur_opslaan(jsonb, jsonb, uuid[]) from public, anon;
grant execute on function public.factuur_opslaan(jsonb, jsonb, uuid[]) to authenticated;

-- Controle: hoort 2 te geven.
select count(*) as factuurtabellen from information_schema.tables
where table_schema = 'public' and table_name in ('facturen', 'factuurregels');
