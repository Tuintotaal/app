-- Hovenier-app: fase 2, deel 1 — bedrijfsgegevens en offertes
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.
-- Offerte: tuindeel → onderdeel → regel. Regelbedrag = aantal × prijs, afgerond op 2 decimalen (excl. btw).

-- =========================================================
-- Bedrijfsgegevens (één regel)
-- =========================================================
create table public.bedrijf (
  id integer primary key default 1 check (id = 1),
  naam text not null default '[Bedrijfsnaam]',
  adres text,
  postcode text,
  plaats text,
  telefoon text,
  email text,
  website text,
  kvk text,
  btw_nummer text,
  iban text,
  betaaltermijn_dagen integer not null default 14 check (betaaltermijn_dagen >= 0),
  offerte_geldig_dagen integer not null default 30 check (offerte_geldig_dagen > 0),
  offerte_inleiding text,
  offerte_afsluiting text,
  bijgewerkt_op timestamptz not null default now()
);

create trigger bedrijf_bijgewerkt_op
  before update on public.bedrijf
  for each row execute function public.zet_bijgewerkt_op();

alter table public.bedrijf enable row level security;
revoke all on public.bedrijf from anon;
grant select, update on public.bedrijf to authenticated;

create policy "Ingelogd: bedrijfsgegevens lezen"
  on public.bedrijf for select to authenticated
  using (true);

create policy "Eigenaar: bedrijfsgegevens wijzigen"
  on public.bedrijf for update to authenticated
  using ((select public.is_eigenaar()))
  with check ((select public.is_eigenaar()));

insert into public.bedrijf (id, offerte_inleiding, offerte_afsluiting) values (
  1,
  'Naar aanleiding van ons gesprek doen wij u hierbij graag de volgende offerte toekomen.',
  'Wij vertrouwen erop u hiermee een passende aanbieding te hebben gedaan. Heeft u vragen, neem dan gerust contact met ons op.'
);

-- =========================================================
-- Offertes
-- =========================================================
create table public.offertes (
  id uuid primary key default gen_random_uuid(),
  offertenummer text not null unique,
  project_id uuid not null references public.projecten (id) on delete restrict,
  datum date not null default ((now() at time zone 'Europe/Amsterdam')::date),
  geldig_tot date,
  status text not null default 'concept' check (status in ('concept', 'verstuurd', 'akkoord', 'afgewezen')),
  inleiding text,
  afsluiting text,
  aangemaakt_op timestamptz not null default now(),
  bijgewerkt_op timestamptz not null default now()
);

create index offertes_project_id on public.offertes (project_id);

-- Offertenummer automatisch: OF2026001, OF2026002, ... (en daarna vast).
create function public.zet_offertenummer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jaar integer := extract(year from (now() at time zone 'Europe/Amsterdam'))::integer;
begin
  if tg_op = 'INSERT' then
    new.offertenummer := 'OF' || v_jaar || lpad(public.volgend_nummer('offerte', v_jaar)::text, 3, '0');
  else
    new.offertenummer := old.offertenummer;
  end if;
  return new;
end;
$$;

create trigger offertes_offertenummer
  before insert or update on public.offertes
  for each row execute function public.zet_offertenummer();

create trigger offertes_bijgewerkt_op
  before update on public.offertes
  for each row execute function public.zet_bijgewerkt_op();

create table public.offerte_tuindelen (
  id uuid primary key default gen_random_uuid(),
  offerte_id uuid not null references public.offertes (id) on delete cascade,
  naam text not null,
  volgorde integer not null
);

create index offerte_tuindelen_offerte_id on public.offerte_tuindelen (offerte_id);

create table public.offerte_onderdelen (
  id uuid primary key default gen_random_uuid(),
  tuindeel_id uuid not null references public.offerte_tuindelen (id) on delete cascade,
  naam text not null,
  volgorde integer not null
);

create index offerte_onderdelen_tuindeel_id on public.offerte_onderdelen (tuindeel_id);

create table public.offerteregels (
  id uuid primary key default gen_random_uuid(),
  onderdeel_id uuid not null references public.offerte_onderdelen (id) on delete cascade,
  volgorde integer not null,
  prijsitem_id uuid references public.prijsitems (id) on delete set null,
  omschrijving text not null check (length(trim(omschrijving)) > 0),
  aantal numeric(12, 3) not null,
  eenheid text not null,
  prijs numeric(12, 2) not null,
  btw integer not null check (btw in (0, 9, 21)),
  -- Regelbedrag excl. btw, altijd afgerond op 2 decimalen.
  bedrag numeric(12, 2) generated always as (round(aantal * prijs, 2)) stored
);

create index offerteregels_onderdeel_id on public.offerteregels (onderdeel_id);

-- Alles rond offertes (met prijzen) is alleen voor de eigenaar.
do $$
declare
  t text;
begin
  foreach t in array array['offertes', 'offerte_tuindelen', 'offerte_onderdelen', 'offerteregels'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "Eigenaar: %s beheren" on public.%I for all to authenticated
         using ((select public.is_eigenaar())) with check ((select public.is_eigenaar()))', t, t);
  end loop;
end;
$$;

-- =========================================================
-- Offerte in één keer opslaan (kop + tuindelen + onderdelen + regels).
-- Alleen een concept-offerte kan worden gewijzigd. Loopt met de rechten van de gebruiker (RLS geldt).
-- =========================================================
create function public.offerte_opslaan(p_offerte_id uuid, p_kop jsonb, p_tuindelen jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
  v_tuindeel_id uuid;
  v_onderdeel_id uuid;
  td jsonb;
  od jsonb;
  rg jsonb;
  i integer := 0;
  j integer;
  k integer;
begin
  select status into v_status from public.offertes where id = p_offerte_id for update;
  if v_status is null then
    raise exception 'Offerte niet gevonden';
  end if;
  if v_status <> 'concept' then
    raise exception 'Deze offerte is niet meer in concept en kan niet worden gewijzigd';
  end if;

  update public.offertes set
    datum = (p_kop ->> 'datum')::date,
    geldig_tot = nullif(p_kop ->> 'geldig_tot', '')::date,
    inleiding = nullif(p_kop ->> 'inleiding', ''),
    afsluiting = nullif(p_kop ->> 'afsluiting', '')
  where id = p_offerte_id;

  delete from public.offerte_tuindelen where offerte_id = p_offerte_id;

  for td in select value from jsonb_array_elements(p_tuindelen) loop
    i := i + 1;
    insert into public.offerte_tuindelen (offerte_id, naam, volgorde)
    values (p_offerte_id, coalesce(td ->> 'naam', ''), i)
    returning id into v_tuindeel_id;

    j := 0;
    for od in select value from jsonb_array_elements(td -> 'onderdelen') loop
      j := j + 1;
      insert into public.offerte_onderdelen (tuindeel_id, naam, volgorde)
      values (v_tuindeel_id, coalesce(od ->> 'naam', ''), j)
      returning id into v_onderdeel_id;

      k := 0;
      for rg in select value from jsonb_array_elements(od -> 'regels') loop
        k := k + 1;
        insert into public.offerteregels
          (onderdeel_id, volgorde, prijsitem_id, omschrijving, aantal, eenheid, prijs, btw)
        values (
          v_onderdeel_id,
          k,
          nullif(rg ->> 'prijsitem_id', '')::uuid,
          rg ->> 'omschrijving',
          (rg ->> 'aantal')::numeric,
          rg ->> 'eenheid',
          (rg ->> 'prijs')::numeric,
          (rg ->> 'btw')::integer
        );
      end loop;
    end loop;
  end loop;
end;
$$;

revoke execute on function public.offerte_opslaan(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.offerte_opslaan(uuid, jsonb, jsonb) to authenticated;

-- Controle
select
  (select count(*) from public.bedrijf) as bedrijf,
  (select count(*) from information_schema.tables
     where table_schema = 'public'
       and table_name in ('offertes', 'offerte_tuindelen', 'offerte_onderdelen', 'offerteregels')) as offertetabellen;
