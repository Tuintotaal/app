-- Hovenier-app: prijsgroepen opschonen en automatisch op volgorde nummeren.
-- 1. Groep en soort "Toeslagen" verwijderen (keuze eigenaar).
-- 2. Groepsnummers volgen altijd de volgorde (soort, daarna volgorde van aanmaken):
--    na toevoegen, verwijderen of soort wijzigen wordt opnieuw genummerd,
--    en de artikelcodes schuiven mee (bijv. 09-101 → 10-101).
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.

-- =========================================================
-- 1. Toeslagen weg
-- =========================================================
delete from public.prijsgroepen g
where g.soort = 'toeslag'
  and not exists (select 1 from public.prijsitems i where i.groep_id = g.id);

-- (Geeft een foutmelding als er nog een toeslaggroep mét artikelen is: verwijder die artikelen eerst.)
alter table public.prijsgroepen drop constraint prijsgroepen_soort_check;
alter table public.prijsgroepen add constraint prijsgroepen_soort_check
  check (soort in ('afvoer', 'materiaal', 'planten', 'uren', 'materieel'));

-- =========================================================
-- 2. Automatisch hernummeren
-- =========================================================

-- Nummers en codes mogen tijdens het hernummeren even dubbel zijn; aan het eind moeten ze uniek zijn.
alter table public.prijsgroepen drop constraint prijsgroepen_nummer_key;
alter table public.prijsgroepen add constraint prijsgroepen_nummer_key
  unique (nummer) deferrable initially deferred;

alter table public.prijsitems drop constraint prijsitems_code_key;
alter table public.prijsitems add constraint prijsitems_code_key
  unique (code) deferrable initially deferred;

-- Groepsnummer: bij aanmaken het volgende nummer; daarna alleen te wijzigen door het hernummeren.
create or replace function public.zet_groepsnummer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    select lpad((coalesce(max(nummer::integer), 0) + 1)::text, 2, '0')
      into new.nummer from public.prijsgroepen;
  elsif coalesce(current_setting('app.hernummeren', true), '') <> 'aan' then
    new.nummer := old.nummer;
  end if;
  return new;
end;
$$;

-- Artikelcode: groepsnummer + volgnummer binnen de groep (101, 102, ...).
-- Groep blijft vast; code verandert alleen door het hernummeren van groepen.
create or replace function public.bereken_prijsitem()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_groep text;
  v_volgnummer integer;
begin
  if tg_op = 'INSERT' then
    select nummer into v_groep from public.prijsgroepen where id = new.groep_id;
    select coalesce(max(split_part(code, '-', 2)::integer), 100) + 1
      into v_volgnummer from public.prijsitems where groep_id = new.groep_id;
    new.code := v_groep || '-' || v_volgnummer::text;
  else
    new.groep_id := old.groep_id;
    if coalesce(current_setting('app.hernummeren', true), '') <> 'aan' then
      new.code := old.code;
    end if;
  end if;

  if new.inkoopprijs is not null then
    new.verkoopprijs := round(new.inkoopprijs * (1 + coalesce(new.opslag, 0) / 100), 2);
  end if;

  return new;
end;
$$;

-- Nummert alle groepen 01, 02, 03, ... op volgorde van soort en daarna oud nummer,
-- en zet de artikelcodes daarop aan.
create function public.hernummer_prijsgroepen()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.hernummeren', 'aan', true);

  with volgorde as (
    select
      id,
      lpad(
        row_number() over (
          order by array_position(array['afvoer', 'materiaal', 'planten', 'uren', 'materieel'], soort),
                   nummer::integer
        )::text, 2, '0') as nieuw
    from public.prijsgroepen
  )
  update public.prijsgroepen g
  set nummer = v.nieuw
  from volgorde v
  where g.id = v.id and g.nummer <> v.nieuw;

  update public.prijsitems i
  set code = g.nummer || '-' || split_part(i.code, '-', 2)
  from public.prijsgroepen g
  where g.id = i.groep_id
    and i.code <> g.nummer || '-' || split_part(i.code, '-', 2);

  perform set_config('app.hernummeren', 'uit', true);
end;
$$;

revoke execute on function public.hernummer_prijsgroepen() from public, anon, authenticated;

create function public.na_wijziging_prijsgroepen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.hernummer_prijsgroepen();
  return null;
end;
$$;

create trigger prijsgroepen_hernummeren
  after insert or delete or update of soort on public.prijsgroepen
  for each statement execute function public.na_wijziging_prijsgroepen();

-- Nu één keer hernummeren.
select public.hernummer_prijsgroepen();

-- Controle: overzicht van de groepen en artikelen.
select g.nummer, g.naam, g.soort, count(i.id) as artikelen
from public.prijsgroepen g
left join public.prijsitems i on i.groep_id = g.id
group by g.id
order by g.nummer;
