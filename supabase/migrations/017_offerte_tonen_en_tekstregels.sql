-- Hovenier-app: offerte-PDF zonder prijzen per regel.
-- Per offerteregel:
--   * tonen: false = telt mee in de prijs, maar staat niet op de PDF (bijv. uren, afvoer);
--   * soort: 'regel' (normaal) of 'tekst' (alleen uitleg, zonder aantal en prijs, bijv. "Afmeting 3 x 7 m").
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

alter table public.offerteregels add column if not exists tonen boolean not null default true;
alter table public.offerteregels add column if not exists soort text not null default 'regel';
alter table public.offerteregels drop constraint if exists offerteregels_soort_check;
alter table public.offerteregels add constraint offerteregels_soort_check check (soort in ('regel', 'tekst'));

-- Opslaan neemt de nieuwe velden mee.
create or replace function public.offerte_opslaan(p_offerte_id uuid, p_kop jsonb, p_tuindelen jsonb)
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
          (onderdeel_id, volgorde, prijsitem_id, omschrijving, aantal, eenheid, prijs, btw, tonen, soort)
        values (
          v_onderdeel_id,
          k,
          nullif(rg ->> 'prijsitem_id', '')::uuid,
          rg ->> 'omschrijving',
          (rg ->> 'aantal')::numeric,
          rg ->> 'eenheid',
          (rg ->> 'prijs')::numeric,
          (rg ->> 'btw')::integer,
          coalesce((rg ->> 'tonen')::boolean, true),
          coalesce(nullif(rg ->> 'soort', ''), 'regel')
        );
      end loop;
    end loop;
  end loop;
end;
$$;

-- Controle: hoort 2 te geven (beide nieuwe kolommen aanwezig).
select count(*) as nieuwe_kolommen from information_schema.columns
where table_schema = 'public' and table_name = 'offerteregels' and column_name in ('tonen', 'soort');
