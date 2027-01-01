# Nog in te vullen voor het nieuwe bedrijf

Deze app is een kopie met **tijdelijke waarden**. Vul onderstaande punten in voordat de app echt wordt gebruikt.

## 1. In de code (één keer, door de ontwikkelaar)

| Wat | Waar | Nu (tijdelijk) |
|---|---|---|
| Bedrijfsnaam (app-naam, tabblad, PDF's, back-up) | `src/lib/huisstijl.ts` → `BEDRIJFSNAAM` | `[Bedrijfsnaam]` |
| Afzender factuurmail (naam en e-mailadres) | `src/lib/huisstijl.ts` → `AFZENDER_NAAM`, `AFZENDER_EMAIL` | `[Naam]`, `[E-mailadres]` |
| Kleuren (app, PDF's, telefoonbalk) | `src/lib/huisstijl.ts` → `KLEUR_DONKER`, `KLEUR_LICHT`, `KLEUR_ZACHT` | grijsblauw `#3F4A5A`, `#7A8BA0`, `#F1F3F6` |
| Dezelfde kleuren voor de schermen | `src/app/globals.css` → `--color-merk-donker`, `--color-merk-licht`, `--color-merk-zacht` | zelfde grijsblauw |
| Logo | `assets/logo-origineel.png` vervangen (vierkant, liefst transparante achtergrond), daarna `node scripts/maak-iconen.mjs` | grijs vlak met "LOGO" |
| Naam van de app bij Cloudflare | `wrangler.jsonc` → `name` en `service` (moeten gelijk zijn aan de projectnaam in Cloudflare) | `hovenier-app` |
| Standaard bedrijfsnaam in de database (alleen bij een lege database) | `supabase/migrations/006_offertes.sql` → `default '[Bedrijfsnaam]'` | `[Bedrijfsnaam]` |

## 2. Eigen accounts en diensten (gratis)

1. **GitHub**: privé repository (deze code staat erin).
2. **Supabase**: nieuw project, **regio in de EU**.
   - Alle bestanden in `supabase/migrations/` **op volgorde** uitvoeren (001 t/m 022) in de SQL Editor.
   - Authentication → Users → eigen account aanmaken (Auto Confirm aan).
   - Authentication → Sign In / Providers → **Allow new users to sign up uit**.
3. **`.env.local`** in deze map (niet in Git) met de eigen Supabase-gegevens:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<eigen-project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
4. **Cloudflare** Workers: koppelen aan de GitHub-repository, met
   - build command `npx opennextjs-cloudflare build`, deploy command `npx opennextjs-cloudflare deploy`
   - build variables: dezelfde twee `NEXT_PUBLIC_...` waarden als in `.env.local`.
5. **Automatische back-up** (GitHub → Settings → Secrets and variables → Actions):
   `SUPABASE_DB_URL` (Session pooler-verbinding met databasewachtwoord) en `BACKUP_WACHTWOORD` (zelf kiezen en goed bewaren).

## 3. In de app zelf (door de eigenaar, na het inloggen)

| Wat | Waar in de app |
|---|---|
| Bedrijfsnaam, adres, telefoon, e-mail, website | Meer → Bedrijf |
| **KvK-nummer, btw-nummer, IBAN** | Meer → Bedrijf |
| Betaaltermijn facturen, geldigheid offertes | Meer → Bedrijf |
| Standaardteksten boven/onder offertes | Meer → Bedrijf |
| **Uurtarieven** (staan nu op € 0,00) | Meer → Prijslijst → groep Uren, artikelen "Uurtarief onderhoud" en "Uurtarief aanleg" |
| Welke artikelen de uurtarieven zijn (staat al goed) | Meer → Bedrijf → Uurtarieven werkbon |
| Standaard-opslag en standaard werkzaamheid per groep | Meer → Prijslijst → Groepen beheren |
| Klanten, prijslijst | Zelf invoeren (de database is leeg) |
| Factuurnummers laten doortellen na facturen uit een ander programma | Eenmalig in Supabase, zie de uitleg bovenin `supabase/migrations/010_facturen.sql` |
