-- Hovenier-app: de laatst gemaakte, nog niet verstuurde creditfactuur verwijderen.
-- Het nummer komt vrij en alles gaat terug zoals het was:
--   * oorspronkelijke factuur weer "open" (als hij door de credit op "gecrediteerd" was gezet);
--   * registraties die naar de werkbon waren teruggezet, weer gekoppeld aan de oorspronkelijke factuur.
-- Niet als die registraties intussen opnieuw gefactureerd of gewijzigd zijn, en niet als de credit al is terugbetaald.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

-- Bij een creditfactuur onthouden welke registraties naar de werkbon zijn teruggezet.
alter table public.facturen add column if not exists teruggezette_registraties uuid[];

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
  v_teruggezet uuid[];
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

  if v_volledig and p_registraties_terug then
    select coalesce(array_agg(id), '{}') into v_teruggezet from public.registraties where factuur_id = p_factuur_id;
  end if;

  v_volgnummer := public.volgend_nummer('factuur', v_jaar);

  insert into public.facturen (factuurnummer, klant_id, project_id, datum, vervaldatum, betreft, credit_van, status, betaald_op, teruggezette_registraties)
  values (
    'FA' || v_jaar::text || case when v_volgnummer < 1000 then lpad(v_volgnummer::text, 3, '0') else v_volgnummer::text end,
    v_origineel.klant_id,
    v_origineel.project_id,
    p_datum,
    p_vervaldatum,
    'Creditfactuur voor factuur ' || v_origineel.factuurnummer,
    p_factuur_id,
    case when v_volledig and v_origineel.status = 'open' then 'betaald' else 'open' end,
    case when v_volledig and v_origineel.status = 'open' then p_datum end,
    coalesce(v_teruggezet, '{}')  -- leeg = niets teruggezet; null = gemaakt vóór deze versie
  )
  returning id into v_credit_id;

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

-- Creditfactuur verwijderen; geeft het id van de oorspronkelijke factuur terug.
create or replace function public.creditfactuur_verwijderen(p_credit_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_credit public.facturen%rowtype;
  v_origineel public.facturen%rowtype;
  v_jaar integer;
  v_volgnummer integer;
  v_laatste integer;
  v_aantal integer;
begin
  if not public.is_eigenaar() then
    raise exception 'Geen rechten om facturen te verwijderen';
  end if;

  select * into v_credit from public.facturen where id = p_credit_id for update;
  if not found or v_credit.credit_van is null then
    raise exception 'Deze creditfactuur bestaat niet';
  end if;
  select * into v_origineel from public.facturen where id = v_credit.credit_van for update;

  if v_credit.teruggezette_registraties is null then
    raise exception 'Deze creditfactuur is gemaakt voordat verwijderen mogelijk was en kan niet worden verwijderd';
  end if;

  -- Al terugbetaald? (Alleen "verrekend" bij een volledig gecrediteerde, onbetaalde factuur mag nog terug.)
  if v_credit.status = 'betaald' and v_origineel.status <> 'gecrediteerd' then
    raise exception 'Deze creditfactuur is al terugbetaald en kan niet worden verwijderd';
  end if;

  v_jaar := substring(v_credit.factuurnummer from 3 for 4)::integer;
  v_volgnummer := substring(v_credit.factuurnummer from 7)::integer;
  select laatste into v_laatste from public.nummerreeksen where soort = 'factuur' and jaar = v_jaar for update;
  if v_laatste is distinct from v_volgnummer then
    raise exception 'Alleen de laatst gemaakte factuur of creditfactuur kan worden verwijderd (anders ontstaat er een gat in de nummering)';
  end if;

  -- Teruggezette registraties moeten nog ongewijzigd op de werkbon staan.
  if coalesce(array_length(v_credit.teruggezette_registraties, 1), 0) > 0 then
    select count(*) into v_aantal from public.registraties
    where id = any (v_credit.teruggezette_registraties) and status = 'open' and factuur_id is null;
    if v_aantal <> array_length(v_credit.teruggezette_registraties, 1) then
      raise exception 'De registraties van deze factuur zijn intussen opnieuw gefactureerd of verwijderd';
    end if;
  end if;

  perform set_config('app.factuur_verwijderen', 'aan', true);

  if coalesce(array_length(v_credit.teruggezette_registraties, 1), 0) > 0 then
    update public.registraties set status = 'gefactureerd', factuur_id = v_origineel.id
    where id = any (v_credit.teruggezette_registraties);
  end if;
  if v_origineel.status = 'gecrediteerd' then
    update public.facturen set status = 'open' where id = v_origineel.id;
  end if;
  delete from public.factuurregels where factuur_id = p_credit_id;
  delete from public.facturen where id = p_credit_id;
  update public.nummerreeksen set laatste = laatste - 1 where soort = 'factuur' and jaar = v_jaar;

  perform set_config('app.factuur_verwijderen', 'uit', true);
  return v_origineel.id;
end;
$$;

revoke execute on function public.creditfactuur_verwijderen(uuid) from public, anon;
grant execute on function public.creditfactuur_verwijderen(uuid) to authenticated;

-- Controle: hoort "ja" en 1 te geven.
select
  case when exists (select 1 from information_schema.columns where table_name = 'facturen' and column_name = 'teruggezette_registraties') then 'ja' else 'nee' end as nieuwe_kolom,
  (select count(*) from pg_proc where proname = 'creditfactuur_verwijderen') as functie;
