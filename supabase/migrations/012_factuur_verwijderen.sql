-- Hovenier-app: de laatst gemaakte factuur verwijderen (bijv. om te wijzigen), zodat het nummer vrijkomt.
-- Regels (wettelijk: doorlopende nummering zonder gaten):
--   * alleen de factuur met het hoogste nummer van dat jaar (anders ontstaat een gat);
--   * alleen als hij nog niet als betaald is gemarkeerd;
--   * alleen bedoeld voor facturen die nog niet naar de klant zijn gestuurd (de app vraagt dat eerst).
-- De registraties gaan terug naar de werkbon; het offerte-restant telt weer mee.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.

-- De "ligt vast"-triggers laten verwijderen alleen toe vanuit factuur_verwijderen.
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
  if (new.factuurnummer, new.klant_id, new.project_id, new.datum, new.vervaldatum, new.betreft)
     is distinct from
     (old.factuurnummer, old.klant_id, old.project_id, old.datum, old.vervaldatum, old.betreft) then
    raise exception 'Een opgeslagen factuur kan niet worden gewijzigd. Maak een creditfactuur.';
  end if;
  return new;
end;
$$;

create or replace function public.factuurregel_ligt_vast()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('app.factuur_verwijderen', true), '') = 'aan' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception 'Factuurregels kunnen niet worden gewijzigd of verwijderd.';
end;
$$;

create or replace function public.registratie_vast_na_factuur()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'gefactureerd' and coalesce(current_setting('app.factuur_verwijderen', true), '') <> 'aan' then
    raise exception 'Deze registratie is al gefactureerd en kan niet meer worden gewijzigd';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- Verwijdert de factuur als dat mag; geeft het project-id terug (of null).
create function public.factuur_verwijderen(p_factuur_id uuid)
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
  if v_factuur.status <> 'open' then
    raise exception 'Een betaalde factuur kan niet worden verwijderd';
  end if;

  -- FA2026005 → jaar 2026, volgnummer 5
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

revoke execute on function public.factuur_verwijderen(uuid) from public, anon;
grant execute on function public.factuur_verwijderen(uuid) to authenticated;

-- Controle: hoort 1 te geven.
select count(*) as functie_aanwezig from pg_proc where proname = 'factuur_verwijderen';
