-- Hovenier-app: standaard zinnetje per prijsgroep voor de offerte (bijv. "Leveren en plaatsen").
-- Bij een artikel uit deze groep zet de offerte het zinnetje vóór de omschrijving.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

alter table public.prijsgroepen add column if not exists standaard_zin text;

-- Beginwaarden (alleen waar nog niets is ingevuld): eerst per soort, dan per bekende groepsnaam.
update public.prijsgroepen set standaard_zin = case soort
    when 'materiaal' then 'Leveren en plaatsen'
    when 'planten' then 'Leveren en planten'
    else null
  end
where standaard_zin is null;

update public.prijsgroepen set standaard_zin = 'Leveren en aanbrengen'
where standaard_zin = 'Leveren en plaatsen' and (naam ilike '%bestrating%' or naam ilike '%grond%' or naam ilike '%zand%' or naam ilike '%grind%');

update public.prijsgroepen set standaard_zin = 'Leveren en aanleggen'
where standaard_zin = 'Leveren en plaatsen' and naam ilike '%beregening%';

update public.prijsgroepen set standaard_zin = 'Leveren en installeren'
where standaard_zin = 'Leveren en plaatsen' and naam ilike '%verlichting%';

-- Controle: overzicht van de groepen met hun zinnetje.
select nummer, naam, standaard_zin from public.prijsgroepen order by nummer;
