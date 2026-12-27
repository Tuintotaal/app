-- Hovenier-app: oudere, nog niet verstuurde factuur laten vervallen.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. (Na 012.) Kan veilig vaker worden uitgevoerd.

-- =========================================================
-- Oudere, nog niet verstuurde factuur laten vervallen.
-- Het nummer blijft gebruikt (verklaarbaar gat), de factuur blijft zichtbaar als "Vervallen",
-- registraties gaan terug naar de werkbon en het offerte-restant telt weer mee.
-- =========================================================
alter table public.facturen drop constraint if exists facturen_status_check;
alter table public.facturen add constraint facturen_status_check check (status in ('open', 'betaald', 'vervallen'));
alter table public.facturen add column if not exists vervallen_op date;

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

revoke execute on function public.factuur_vervallen(uuid) from public, anon;
grant execute on function public.factuur_vervallen(uuid) to authenticated;

-- Een vervallen factuur blijft vervallen (niet terug naar open of betaald).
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
  if old.status = 'vervallen' then
    raise exception 'Een vervallen factuur kan niet meer worden gewijzigd.';
  end if;
  if (new.factuurnummer, new.klant_id, new.project_id, new.datum, new.vervaldatum, new.betreft)
     is distinct from
     (old.factuurnummer, old.klant_id, old.project_id, old.datum, old.vervaldatum, old.betreft) then
    raise exception 'Een opgeslagen factuur kan niet worden gewijzigd. Maak een creditfactuur.';
  end if;
  return new;
end;
$$;

-- Controle: hoort 2 te geven (beide functies aanwezig).
select count(*) as functies_aanwezig from pg_proc where proname in ('factuur_verwijderen', 'factuur_vervallen');
