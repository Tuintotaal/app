-- Hovenier-app: onthouden wanneer de eigenaar voor het laatst zelf een back-up heeft gedownload (Alles exporteren),
-- zodat de app eraan kan herinneren als dat langer dan een maand geleden is.
-- Uitvoeren in Supabase: SQL Editor → plakken → Run. Kan veilig vaker worden uitgevoerd.

alter table public.bedrijf add column if not exists laatste_backup_op timestamptz;

-- Controle: hoort 1 te geven.
select count(*) as nieuwe_kolom from information_schema.columns
where table_schema = 'public' and table_name = 'bedrijf' and column_name = 'laatste_backup_op';
