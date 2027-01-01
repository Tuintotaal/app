-- Hovenier-app: eenheden kg en ton, betaling vóór aanvang, standaardtekst factuurmail, personeel met verlof.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

-- =========================================================
-- Eenheden kg en ton in de prijslijst
-- =========================================================
alter table public.prijsitems
  drop constraint if exists prijsitems_eenheid_check,
  add constraint prijsitems_eenheid_check
    check (eenheid in ('stuk', 'm²', 'm¹', 'm³', 'kg', 'ton', 'zak', 'doos', 'dag', 'uur'));

-- =========================================================
-- Standaardtekst voor de mail bij een factuur (leeg = de tekst uit de app)
-- =========================================================
alter table public.bedrijf add column if not exists factuur_mailtekst text;

-- =========================================================
-- Betaalconditie per factuur: binnen de betaaltermijn, of vóór aanvang van de werkzaamheden
-- =========================================================
alter table public.facturen add column if not exists betaalconditie text not null default 'termijn';
alter table public.facturen drop constraint if exists facturen_betaalconditie_check;
alter table public.facturen add constraint facturen_betaalconditie_check check (betaalconditie in ('termijn', 'voor_aanvang'));

create or replace function public.factuur_opslaan(p_kop jsonb, p_regels jsonb, p_registratie_ids uuid[])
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

  insert into public.facturen (factuurnummer, klant_id, project_id, datum, vervaldatum, betreft, betaalconditie)
  values (
    'FA' || v_jaar::text || case when v_volgnummer < 1000 then lpad(v_volgnummer::text, 3, '0') else v_volgnummer::text end,
    (p_kop ->> 'klant_id')::uuid,
    v_project,
    v_datum,
    (p_kop ->> 'vervaldatum')::date,
    nullif(p_kop ->> 'betreft', ''),
    coalesce(nullif(p_kop ->> 'betaalconditie', ''), 'termijn')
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

-- Ook de betaalconditie van een opgeslagen factuur ligt vast.
create or replace function public.factuur_ligt_vast()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('app.factuur_verwijderen', true), '') = 'aan' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Een opgeslagen factuur kan niet worden verwijderd. Maak een creditfactuur.';
  end if;
  if old.status in ('vervallen', 'gecrediteerd') then
    raise exception 'Een vervallen of gecrediteerde factuur kan niet meer worden gewijzigd.';
  end if;
  if (new.factuurnummer, new.klant_id, new.project_id, new.datum, new.vervaldatum, new.betreft, new.betaalconditie, new.credit_van)
     is distinct from
     (old.factuurnummer, old.klant_id, old.project_id, old.datum, old.vervaldatum, old.betreft, old.betaalconditie, old.credit_van) then
    raise exception 'Een opgeslagen factuur kan niet worden gewijzigd. Maak een creditfactuur.';
  end if;
  return new;
end;
$$;

-- =========================================================
-- Personeel: medewerkers, rechten per jaar en verlof (alles in minuten, op hele kwartieren)
-- =========================================================
create table if not exists public.medewerkers (
  id uuid primary key default gen_random_uuid(),
  naam text not null check (length(trim(naam)) > 0),
  aangemaakt_op timestamptz not null default now()
);
create unique index if not exists medewerkers_naam on public.medewerkers (lower(trim(naam)));

create table if not exists public.verlofrechten (
  id uuid primary key default gen_random_uuid(),
  medewerker_id uuid not null references public.medewerkers (id) on delete cascade,
  jaar integer not null check (jaar between 2000 and 2100),
  vakantie_minuten integer not null default 0 check (vakantie_minuten >= 0 and vakantie_minuten % 15 = 0),
  atv_minuten integer not null default 0 check (atv_minuten >= 0 and atv_minuten % 15 = 0),
  unique (medewerker_id, jaar)
);

create table if not exists public.verlof (
  id uuid primary key default gen_random_uuid(),
  medewerker_id uuid not null references public.medewerkers (id) on delete cascade,
  soort text not null check (soort in ('vakantie', 'atv')),
  van date not null,
  tot date not null,
  minuten integer not null check (minuten > 0 and minuten % 15 = 0),
  status text not null default 'aangevraagd' check (status in ('aangevraagd', 'goedgekeurd', 'afgewezen')),
  notitie text,
  aangemaakt_op timestamptz not null default now(),
  constraint verlof_periode check (tot >= van and extract(year from van) = extract(year from tot))
);
create index if not exists verlof_medewerker_van on public.verlof (medewerker_id, van);

alter table public.medewerkers enable row level security;
alter table public.verlofrechten enable row level security;
alter table public.verlof enable row level security;
revoke all on public.medewerkers, public.verlofrechten, public.verlof from anon;
grant select, insert, update, delete on public.medewerkers, public.verlofrechten, public.verlof to authenticated;

drop policy if exists "Eigenaar: medewerkers beheren" on public.medewerkers;
create policy "Eigenaar: medewerkers beheren" on public.medewerkers for all to authenticated
  using ((select public.is_eigenaar())) with check ((select public.is_eigenaar()));
drop policy if exists "Eigenaar: verlofrechten beheren" on public.verlofrechten;
create policy "Eigenaar: verlofrechten beheren" on public.verlofrechten for all to authenticated
  using ((select public.is_eigenaar())) with check ((select public.is_eigenaar()));
drop policy if exists "Eigenaar: verlof beheren" on public.verlof;
create policy "Eigenaar: verlof beheren" on public.verlof for all to authenticated
  using ((select public.is_eigenaar())) with check ((select public.is_eigenaar()));

-- Controle: hoort 5 te geven.
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('medewerkers', 'verlofrechten', 'verlof'))
  + (select count(*) from information_schema.columns where table_schema = 'public'
     and (table_name, column_name) in (('facturen', 'betaalconditie'), ('bedrijf', 'factuur_mailtekst'))) as klaar;
