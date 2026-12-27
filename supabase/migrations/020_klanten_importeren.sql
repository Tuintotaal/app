-- Hovenier-app: klanten in één keer importeren (Klanten → Importeren).
-- Alles of niets: gaat er iets mis, dan wordt er geen enkele klant toegevoegd.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

create or replace function public.klanten_importeren(p_klanten jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_teller text := pg_get_serial_sequence('public.klanten', 'klantnummer');
  v_volgende bigint;
  v_met integer;
  v_zonder integer;
begin
  if not public.is_eigenaar() then
    raise exception 'geen rechten' using errcode = '42501';
  end if;
  if jsonb_typeof(p_klanten) is distinct from 'array' or jsonb_array_length(p_klanten) > 1000 then
    raise exception 'ongeldige lijst' using errcode = '22023';
  end if;

  lock table public.klanten in share row exclusive mode;

  -- Eerst de klanten met een eigen nummer.
  insert into public.klanten (klantnummer, naam, adres, postcode, plaats, telefoon, email, notities)
  select k.klantnummer, k.naam, k.adres, k.postcode, k.plaats, k.telefoon, k.email, k.notities
  from jsonb_to_recordset(p_klanten) as k(
    klantnummer integer, naam text, adres text, postcode text, plaats text, telefoon text, email text, notities text)
  where k.klantnummer is not null;
  get diagnostics v_met = row_count;

  -- De automatische nummering verder laten gaan na het hoogste nummer.
  v_volgende := nextval(v_teller::regclass);
  perform setval(
    v_teller::regclass,
    greatest(v_volgende, (select coalesce(max(klantnummer), 0) + 1 from public.klanten)),
    false);

  -- Daarna de klanten zonder nummer; die krijgen er automatisch een.
  insert into public.klanten (naam, adres, postcode, plaats, telefoon, email, notities)
  select k.naam, k.adres, k.postcode, k.plaats, k.telefoon, k.email, k.notities
  from jsonb_to_recordset(p_klanten) as k(
    klantnummer integer, naam text, adres text, postcode text, plaats text, telefoon text, email text, notities text)
  where k.klantnummer is null;
  get diagnostics v_zonder = row_count;

  return v_met + v_zonder;
end;
$$;

revoke all on function public.klanten_importeren(jsonb) from public, anon;
grant execute on function public.klanten_importeren(jsonb) to authenticated;

-- Controle: hoort 1 te geven.
select count(*) as nieuwe_functie from pg_proc where proname = 'klanten_importeren';
