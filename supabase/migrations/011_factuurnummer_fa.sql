-- Hovenier-app: factuurnummers met FA ervoor (FA2027001, FA2027002, ...).
-- Vervangt de functie factuur_opslaan uit 010 (het kan zijn dat daar nog de versie zonder FA is uitgevoerd).
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.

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

-- Controle: hoort "ja" te geven als de functie nu FA gebruikt, en 0 facturen.
select
  case when pg_get_functiondef('public.factuur_opslaan(jsonb, jsonb, uuid[])'::regprocedure) like '%''FA''%' then 'ja' else 'nee' end as nummer_met_fa,
  (select count(*) from public.facturen) as facturen_tot_nu;
