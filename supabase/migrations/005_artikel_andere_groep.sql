-- Hovenier-app: artikel naar een andere groep kunnen verplaatsen.
-- Het artikel krijgt dan een nieuwe code in die groep (bijv. 02-105 → 03-112).
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.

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
  if tg_op = 'INSERT' or new.groep_id is distinct from old.groep_id then
    -- Nieuw artikel of andere groep: volgende code in die groep.
    select nummer into v_groep from public.prijsgroepen where id = new.groep_id;
    select coalesce(max(split_part(code, '-', 2)::integer), 100) + 1
      into v_volgnummer from public.prijsitems
      where groep_id = new.groep_id and id is distinct from new.id;
    new.code := v_groep || '-' || v_volgnummer::text;
  elsif coalesce(current_setting('app.hernummeren', true), '') <> 'aan' then
    -- Code verandert alleen door een andere groep of het hernummeren van groepen.
    new.code := old.code;
  end if;

  if new.inkoopprijs is not null then
    new.verkoopprijs := round(new.inkoopprijs * (1 + coalesce(new.opslag, 0) / 100), 2);
  end if;

  return new;
end;
$$;

-- Controle: hoort 1 te geven.
select count(*) as aangepast from pg_proc where proname = 'bereken_prijsitem';
