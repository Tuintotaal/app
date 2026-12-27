-- Hovenier-app: eenheid "kg" toevoegen aan de prijslijst.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

alter table public.prijsitems
  drop constraint if exists prijsitems_eenheid_check,
  add constraint prijsitems_eenheid_check
    check (eenheid in ('stuk', 'm²', 'm¹', 'm³', 'kg', 'zak', 'doos', 'dag', 'uur'));

-- Controle: hoort "ja" te geven.
select case when pg_get_constraintdef(oid) like '%kg%' then 'ja' else 'nee' end as kg_toegevoegd
from pg_constraint
where conrelid = 'public.prijsitems'::regclass and conname = 'prijsitems_eenheid_check';
