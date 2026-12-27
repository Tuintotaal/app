-- Hovenier-app: fase 1, deel 3 — prijslijst (groepen en artikelen)
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.
-- Bedragen excl. btw. Verkoopprijs = inkoopprijs × (1 + opslag%), afgerond op 2 decimalen.

-- =========================================================
-- Prijsgroepen
-- =========================================================
create table public.prijsgroepen (
  id uuid primary key default gen_random_uuid(),
  nummer text not null unique check (nummer ~ '^\d{2}$'),
  naam text not null check (length(trim(naam)) > 0),
  soort text not null check (soort in ('afvoer', 'materiaal', 'planten', 'uren', 'materieel', 'toeslag')),
  standaard_opslag numeric(6, 2) not null default 0 check (standaard_opslag >= 0),
  standaard_btw integer not null default 21 check (standaard_btw in (0, 9, 21)),
  aangemaakt_op timestamptz not null default now()
);

-- Groepsnummer automatisch (volgende vrije nummer) en daarna vast.
create function public.zet_groepsnummer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.nummer is null then
      select lpad((coalesce(max(nummer::integer), 0) + 1)::text, 2, '0')
        into new.nummer from public.prijsgroepen;
    end if;
  else
    new.nummer := old.nummer;
  end if;
  return new;
end;
$$;

create trigger prijsgroepen_nummer
  before insert or update on public.prijsgroepen
  for each row execute function public.zet_groepsnummer();

alter table public.prijsgroepen enable row level security;
revoke all on public.prijsgroepen from anon;
grant select, insert, update, delete on public.prijsgroepen to authenticated;

create policy "Ingelogd: prijsgroepen lezen"
  on public.prijsgroepen for select to authenticated
  using (true);

create policy "Eigenaar: prijsgroepen toevoegen"
  on public.prijsgroepen for insert to authenticated
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: prijsgroepen wijzigen"
  on public.prijsgroepen for update to authenticated
  using ((select public.is_eigenaar()))
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: prijsgroepen verwijderen"
  on public.prijsgroepen for delete to authenticated
  using ((select public.is_eigenaar()));

-- =========================================================
-- Prijsitems (artikelen)
-- =========================================================
create table public.prijsitems (
  id uuid primary key default gen_random_uuid(),
  groep_id uuid not null references public.prijsgroepen (id) on delete restrict,
  code text not null unique,
  naam text not null check (length(trim(naam)) > 0),
  eenheid text not null check (eenheid in ('stuk', 'm²', 'm¹', 'm³', 'zak', 'doos', 'dag', 'uur')),
  inkoopprijs numeric(12, 2) check (inkoopprijs >= 0),
  opslag numeric(6, 2) check (opslag >= 0),
  verkoopprijs numeric(12, 2) not null check (verkoopprijs >= 0),
  btw integer not null check (btw in (0, 9, 21)),
  favoriet boolean not null default false,
  notities text,
  aangemaakt_op timestamptz not null default now(),
  bijgewerkt_op timestamptz not null default now()
);

create index prijsitems_groep_id on public.prijsitems (groep_id);

-- Code automatisch (bijv. 01-101), groep en code daarna vast,
-- en verkoopprijs altijd uitgerekend als er een inkoopprijs is.
create function public.bereken_prijsitem()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_groep text;
begin
  if tg_op = 'INSERT' then
    select nummer into v_groep from public.prijsgroepen where id = new.groep_id;
    new.code := v_groep || '-' || (100 + public.volgend_nummer('artikel-' || v_groep, 0))::text;
  else
    new.code := old.code;
    new.groep_id := old.groep_id;
  end if;

  if new.inkoopprijs is not null then
    new.verkoopprijs := round(new.inkoopprijs * (1 + coalesce(new.opslag, 0) / 100), 2);
  end if;

  return new;
end;
$$;

create trigger prijsitems_berekenen
  before insert or update on public.prijsitems
  for each row execute function public.bereken_prijsitem();

create trigger prijsitems_bijgewerkt_op
  before update on public.prijsitems
  for each row execute function public.zet_bijgewerkt_op();

alter table public.prijsitems enable row level security;
revoke all on public.prijsitems from anon;
grant select, insert, update, delete on public.prijsitems to authenticated;

-- Prijzen zijn alleen voor de eigenaar (medewerkers zien later een versie zonder prijzen).
create policy "Eigenaar: prijsitems lezen"
  on public.prijsitems for select to authenticated
  using ((select public.is_eigenaar()));

create policy "Eigenaar: prijsitems toevoegen"
  on public.prijsitems for insert to authenticated
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: prijsitems wijzigen"
  on public.prijsitems for update to authenticated
  using ((select public.is_eigenaar()))
  with check ((select public.is_eigenaar()));

create policy "Eigenaar: prijsitems verwijderen"
  on public.prijsitems for delete to authenticated
  using ((select public.is_eigenaar()));

-- =========================================================
-- Beginvulling: groepen en uurtarieven
-- =========================================================
insert into public.prijsgroepen (nummer, naam, soort, standaard_btw) values
  ('01', 'Afvoer', 'afvoer', 21),
  ('02', 'Bestrating', 'materiaal', 21),
  ('03', 'Hout & schuttingen', 'materiaal', 21),
  ('04', 'Grond, zand & grind', 'materiaal', 21),
  ('05', 'Beregening', 'materiaal', 21),
  ('06', 'Verlichting', 'materiaal', 21),
  ('07', 'Overig materiaal', 'materiaal', 21),
  ('08', 'Planten', 'planten', 9),
  ('09', 'Uren', 'uren', 21),
  ('10', 'Materieel', 'materieel', 21),
  ('11', 'Toeslagen', 'toeslag', 21);

-- Uurtarieven: TIJDELIJK op 0,00 — zelf invullen in de app (Prijslijst → groep Uren).
insert into public.prijsitems (groep_id, naam, eenheid, verkoopprijs, btw, favoriet)
select id, 'Uurtarief onderhoud', 'uur', 0.00, 21, true from public.prijsgroepen where nummer = '09';

insert into public.prijsitems (groep_id, naam, eenheid, verkoopprijs, btw, favoriet)
select id, 'Uurtarief aanleg', 'uur', 0.00, 21, true from public.prijsgroepen where nummer = '09';

-- Controle: 11 groepen, 2 artikelen.
select
  (select count(*) from public.prijsgroepen) as groepen,
  (select count(*) from public.prijsitems) as artikelen;
