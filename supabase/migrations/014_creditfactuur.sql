-- Hovenier-app: creditfactuur.
-- Een creditfactuur heeft een eigen nummer in de FA-reeks, negatieve regels en verwijst naar de originele factuur.
-- Volledig crediteren van een open factuur: origineel "gecrediteerd", creditfactuur meteen verrekend (betaald).
-- Crediteren van een betaalde factuur (of gedeeltelijk): creditfactuur "open" = nog terug te betalen/verrekenen.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

alter table public.facturen add column if not exists credit_van uuid references public.facturen (id) on delete restrict;
create unique index if not exists facturen_een_credit_per_factuur on public.facturen (credit_van) where credit_van is not null;

alter table public.facturen drop constraint if exists facturen_status_check;
alter table public.facturen add constraint facturen_status_check
  check (status in ('open', 'betaald', 'vervallen', 'gecrediteerd'));

create or replace function public.factuur_crediteren(
  p_factuur_id uuid,
  p_regel_ids uuid[],
  p_datum date,
  p_vervaldatum date,
  p_registraties_terug boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_origineel public.facturen%rowtype;
  v_credit_id uuid;
  v_jaar integer := extract(year from p_datum)::integer;
  v_volgnummer integer;
  v_alle integer;
  v_gekozen integer;
  v_volledig boolean;
begin
  if not public.is_eigenaar() then
    raise exception 'Geen rechten om facturen te maken';
  end if;

  select * into v_origineel from public.facturen where id = p_factuur_id for update;
  if not found then
    raise exception 'Deze factuur bestaat niet';
  end if;
  if v_origineel.credit_van is not null then
    raise exception 'Een creditfactuur kan zelf niet worden gecrediteerd';
  end if;
  if v_origineel.status not in ('open', 'betaald') then
    raise exception 'Deze factuur kan niet (meer) worden gecrediteerd';
  end if;
  if exists (select 1 from public.facturen where credit_van = p_factuur_id) then
    raise exception 'Voor deze factuur bestaat al een creditfactuur';
  end if;

  select count(*) into v_alle from public.factuurregels where factuur_id = p_factuur_id;
  select count(*) into v_gekozen from public.factuurregels where factuur_id = p_factuur_id and id = any (p_regel_ids);
  if v_gekozen = 0 then
    raise exception 'Kies minstens één regel om te crediteren';
  end if;
  v_volledig := v_gekozen = v_alle;

  v_volgnummer := public.volgend_nummer('factuur', v_jaar);

  insert into public.facturen (factuurnummer, klant_id, project_id, datum, vervaldatum, betreft, credit_van, status, betaald_op)
  values (
    'FA' || v_jaar::text || case when v_volgnummer < 1000 then lpad(v_volgnummer::text, 3, '0') else v_volgnummer::text end,
    v_origineel.klant_id,
    v_origineel.project_id,
    p_datum,
    p_vervaldatum,
    'Creditfactuur voor factuur ' || v_origineel.factuurnummer,
    p_factuur_id,
    case when v_volledig and v_origineel.status = 'open' then 'betaald' else 'open' end,
    case when v_volledig and v_origineel.status = 'open' then p_datum end
  )
  returning id into v_credit_id;

  -- Dezelfde regels, met een negatief aantal (prijs blijft gelijk), in dezelfde volgorde.
  insert into public.factuurregels (factuur_id, volgorde, blok, omschrijving, aantal, eenheid, prijs, btw, offerte_id)
  select v_credit_id, row_number() over (order by volgorde), blok, omschrijving, -aantal, eenheid, prijs, btw, offerte_id
  from public.factuurregels
  where factuur_id = p_factuur_id and id = any (p_regel_ids);

  if v_volledig then
    perform set_config('app.factuur_verwijderen', 'aan', true);
    if p_registraties_terug then
      update public.registraties set status = 'open', factuur_id = null where factuur_id = p_factuur_id;
    end if;
    if v_origineel.status = 'open' then
      update public.facturen set status = 'gecrediteerd' where id = p_factuur_id;
    end if;
    perform set_config('app.factuur_verwijderen', 'uit', true);
  end if;

  return v_credit_id;
end;
$$;

revoke execute on function public.factuur_crediteren(uuid, uuid[], date, date, boolean) from public, anon;
grant execute on function public.factuur_crediteren(uuid, uuid[], date, date, boolean) to authenticated;

-- Verwijderen en vervallen: niet voor creditfacturen, en niet voor facturen waar een creditfactuur bij hoort.
create or replace function public.factuur_verwijderen(p_factuur_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_factuur public.facturen%rowtype;
  v_jaar integer;
  v_volgnummer integer;
  v_laatste integer;
begin
  if not public.is_eigenaar() then
    raise exception 'Geen rechten om facturen te verwijderen';
  end if;

  select * into v_factuur from public.facturen where id = p_factuur_id for update;
  if not found then
    raise exception 'Deze factuur bestaat niet';
  end if;
  if v_factuur.credit_van is not null or exists (select 1 from public.facturen where credit_van = p_factuur_id) then
    raise exception 'Een creditfactuur (of een gecrediteerde factuur) kan niet worden verwijderd';
  end if;
  if v_factuur.status <> 'open' then
    raise exception 'Een betaalde factuur kan niet worden verwijderd';
  end if;

  v_jaar := substring(v_factuur.factuurnummer from 3 for 4)::integer;
  v_volgnummer := substring(v_factuur.factuurnummer from 7)::integer;

  select laatste into v_laatste from public.nummerreeksen
  where soort = 'factuur' and jaar = v_jaar for update;
  if v_laatste is distinct from v_volgnummer then
    raise exception 'Alleen de laatst gemaakte factuur kan worden verwijderd (anders ontstaat er een gat in de nummering)';
  end if;

  perform set_config('app.factuur_verwijderen', 'aan', true);
  update public.registraties set status = 'open', factuur_id = null where factuur_id = p_factuur_id;
  delete from public.factuurregels where factuur_id = p_factuur_id;
  delete from public.facturen where id = p_factuur_id;
  update public.nummerreeksen set laatste = laatste - 1 where soort = 'factuur' and jaar = v_jaar;
  perform set_config('app.factuur_verwijderen', 'uit', true);

  return v_factuur.project_id;
end;
$$;

create or replace function public.factuur_vervallen(p_factuur_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_factuur public.facturen%rowtype;
begin
  if not public.is_eigenaar() then
    raise exception 'Geen rechten om facturen te wijzigen';
  end if;

  select * into v_factuur from public.facturen where id = p_factuur_id for update;
  if not found then
    raise exception 'Deze factuur bestaat niet';
  end if;
  if v_factuur.credit_van is not null or exists (select 1 from public.facturen where credit_van = p_factuur_id) then
    raise exception 'Een creditfactuur (of een gecrediteerde factuur) kan niet vervallen';
  end if;
  if v_factuur.status <> 'open' then
    raise exception 'Alleen een openstaande factuur kan vervallen';
  end if;

  perform set_config('app.factuur_verwijderen', 'aan', true);
  update public.registraties set status = 'open', factuur_id = null where factuur_id = p_factuur_id;
  perform set_config('app.factuur_verwijderen', 'uit', true);

  update public.facturen
  set status = 'vervallen', vervallen_op = (now() at time zone 'Europe/Amsterdam')::date
  where id = p_factuur_id;

  return v_factuur.project_id;
end;
$$;

-- Een gecrediteerde factuur ligt helemaal vast (ook de status).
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
  if (new.factuurnummer, new.klant_id, new.project_id, new.datum, new.vervaldatum, new.betreft, new.credit_van)
     is distinct from
     (old.factuurnummer, old.klant_id, old.project_id, old.datum, old.vervaldatum, old.betreft, old.credit_van) then
    raise exception 'Een opgeslagen factuur kan niet worden gewijzigd. Maak een creditfactuur.';
  end if;
  return new;
end;
$$;

-- Controle: hoort "ja" en 3 te geven.
select
  case when exists (select 1 from information_schema.columns where table_name = 'facturen' and column_name = 'credit_van') then 'ja' else 'nee' end as creditkolom,
  (select count(*) from pg_proc where proname in ('factuur_crediteren', 'factuur_verwijderen', 'factuur_vervallen')) as functies;
