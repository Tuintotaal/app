-- Hovenier-app: werkuren ook als totaal (zonder begin/eind) en met naam van wie ze maakte.
-- Bijvoorbeeld zaterdag: extra mensen mee, alleen hun totale uren invullen.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run.

alter table public.registraties
  add column totaal_minuten integer,
  add column medewerker_naam text;

-- Gewerkte minuten: uit begin/eind/pauze, of het ingevulde totaal.
alter table public.registraties drop column minuten;
alter table public.registraties add column minuten integer generated always as (
  case when soort = 'werkuren' then
    case when begintijd is null then totaal_minuten
         else (extract(epoch from (eindtijd - begintijd)) / 60)::integer - pauze_minuten
    end
  end
) stored;

-- Werkuren: óf begin + eind (+ pauze), óf alleen een totaal; altijd op hele kwartieren.
alter table public.registraties drop constraint werkuren_op_kwartieren;
alter table public.registraties add constraint werkuren_op_kwartieren check (
  soort <> 'werkuren' or (
    (
      begintijd is not null and eindtijd is not null and totaal_minuten is null
      and eindtijd > begintijd
      and extract(second from begintijd) = 0 and extract(second from eindtijd) = 0
      and extract(minute from begintijd)::integer % 15 = 0
      and extract(minute from eindtijd)::integer % 15 = 0
      and pauze_minuten % 15 = 0
      and extract(epoch from (eindtijd - begintijd)) / 60 > pauze_minuten
    ) or (
      begintijd is null and eindtijd is null and pauze_minuten = 0
      and totaal_minuten > 0 and totaal_minuten % 15 = 0
    )
  )
);

-- Controle: hoort 2 te geven (beide nieuwe kolommen aanwezig).
select count(*) as nieuwe_kolommen from information_schema.columns
where table_schema = 'public' and table_name = 'registraties'
  and column_name in ('totaal_minuten', 'medewerker_naam');
