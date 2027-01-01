# Hovenier-app

App voor een hoveniersbedrijf: klanten, offertes, projecten, werkbonnen, uren, agenda, facturen en to do's op één plek. Wat er per bedrijf nog moet worden ingevuld (naam, logo, kleuren, Supabase, Cloudflare): zie [INVULLEN.md](INVULLEN.md).

De gebruiker is meestal geen programmeur. Leg stappen kort uit in gewone taal en vraag het bij twijfel.

## Taal

- Alle teksten in de app zijn **Nederlands**: knoppen, meldingen, foutmeldingen, PDF's.
- Bedragen tonen als `€ 1.642,75` (punt voor duizendtallen, komma voor decimalen). Datums als `17-12-2026`. Gebruik `Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" })` en `nl-NL` voor datums.
- Namen in de code (variabelen, componenten) mogen Nederlands zijn, zoals de vaktermen: klant, project, offerte, werkbon, factuur, tuindeel, onderdeel, regel.

## Rekenregels (belangrijk: de totalen moeten tot op de cent kloppen)

- **Intern altijd excl. btw.** Prijzen worden excl. btw opgeslagen en berekend. Btw komt er pas bij op de offerte of factuur.
- **Afronden per regel op 2 decimalen.** Regelbedrag = aantal × prijs, afgerond op 2 decimalen. Subtotalen en totalen zijn de **som van de afgeronde regels**, nooit opnieuw berekend uit niet-afgeronde getallen.
- Reken met centen (gehele getallen) of een decimaal-veilige methode, niet met losse kommagetallen.
- **Btw: 21% standaard, 9% voor planten.** Btw-percentage hoort bij elke regel. Btw per tarief optellen en tonen.
- Materiaalprijs = inkoopprijs × (1 + opslag%), afgerond op 2 decimalen.
- Uurtarieven: instelbaar in de prijslijst (groep Uren) en gekoppeld bij Bedrijf. Reistijd telt als manuren.
- Eenheden: stuk, m², m¹, m³, kg, ton, zak, doos, dag, uur (lijst `EENHEDEN` in prijzen.ts én controle op `prijsitems.eenheid` in de database).
- **Alle geldberekeningen via [src/lib/geld.ts](src/lib/geld.ts)** (hele centen, afronden half van nul af, gelijk aan Postgres `round()`). Bedragen naar de database als tekst via `centenNaarDecimaal`, nooit als JS-kommagetal. De database rekent de verkoopprijs van een prijsitem zelf uit (trigger `bereken_prijsitem`).
- Prijslijst (`prijsgroepen`, `prijsitems`): codes `GG-NNN` (bijv. 01-101), automatisch. Groepen worden automatisch op volgorde van soort hernummerd en artikelcodes schuiven mee, dus **codes zijn niet vast**. Prijsitems zijn alleen leesbaar voor de eigenaar.
- Offerte-, werkbon- en factuurregels verwijzen naar een prijsitem via `prijsitem_id` (uuid), **nooit via code of naam**, en kopiëren omschrijving, eenheid, prijs en btw op het moment van toevoegen.
- Een bedrag dat incl. btw bedoeld is (zoals een startnota) eerst terugrekenen naar excl. btw; nooit btw over een bedrag incl. btw rekenen.

## Opbouw

- Offerte: tuindeel → onderdeel → regel. Subtotalen per onderdeel en tuindeel.
- **Offerte-PDF zonder prijzen per regel**: per onderdeel één bedrag **excl. btw**, regels alleen met aantal + eenheid + omschrijving; onderaan totaal excl., btw kort per tarief ("Btw 21%", "Btw 9% (planten)"), totaal incl. Regels uit de prijslijst krijgen de **standaard werkzaamheid** van hun groep (`prijsgroepen.standaard_zin`, bijv. "Leveren en plaatsen") vóór de omschrijving; per regel te wijzigen (lijst `ZINNETJES` in prijzen.ts). Per regel `tonen` (false = telt mee in de prijs, niet op de PDF; uren en afvoer standaard verborgen) en `soort` (`regel` of `tekst`). In het offertescherm ziet de eigenaar wél alle prijzen.
- Werkbonregel (tabel `registraties`): soort (werkuren, artikel, materieel) + job (onderhoud, aanleg volgens offerte, meerwerk). De werkbon van een project = registraties met status `open`.
- **Geen start/stop-knop of timer**: uren worden achteraf ingevuld als begin, eind en pauze (of als totaal), **altijd op hele kwartieren**. Uurtarief wordt bij vastleggen gekopieerd: onderhoud → `bedrijf.uurtarief_onderhoud_id`, aanleg en meerwerk → `bedrijf.uurtarief_aanleg_id`. Per persoon staat een eigen tarief in de groep Uren ("Uurtarief Mark"); in het urenscherm kies je de personen en krijgt ieder een eigen registratie met het eigen tarief ([src/lib/uren.ts](src/lib/uren.ts)).
- Factuurnummers doorlopend **zonder gaten**: `FA` + jaar + volgnummer (bijv. `FA2027001`). Nummer wordt pas toegekend bij opslaan, in de databasefunctie `factuur_opslaan`. Een opgeslagen factuur is niet te wijzigen (alleen betaalstatus). De **laatst gemaakte, nog niet betaalde** factuur kan worden verwijderd (`factuur_verwijderen`, nummer komt vrij); een **oudere** open factuur kan **vervallen** (`factuur_vervallen`, nummer blijft gebruikt). Verstuurde/betaalde facturen → creditfactuur (`factuur_crediteren`); de laatst gemaakte, nog niet terugbetaalde creditfactuur kan weg (`creditfactuur_verwijderen`).
- Offertenummers `OF` + jaar + volgnummer, projectnummers jaar-volgnummer (bijv. `2027-001`).
- Rollen: eigenaar en medewerker (medewerker ziet geen prijzen of facturen). Nu alleen eigenaar.
- Betaalconditie per factuur (`facturen.betaalconditie`): `termijn` of `voor_aanvang`. Factuurmail via de eigen mailapp ([src/lib/factuurmail.ts](src/lib/factuurmail.ts)): `.eml`-concept met PDF voor Outlook op de computer, deelmenu met PDF op de telefoon; bewust geen `mailto` (opent Gmail en kan geen bijlage mee).
- PDF delen op de telefoon ([src/components/DeelOpTelefoon.tsx](src/components/DeelOpTelefoon.tsx)): PDF vooraf maken, `navigator.share()` direct bij de tik. Samsung Internet weigert dit; app via Chrome installeren. Geen externe maildienst.
- Nacalculatie per project ([src/lib/nacalculatie.ts](src/lib/nacalculatie.ts)): alle registraties (open én gefactureerd) in een periode, alleen verkoopbedragen excl. btw.
- Personeel: `medewerkers`, `verlofrechten` (per jaar, vakantie en atv) en `verlof`. Alleen goedgekeurd verlof gaat van het saldo af. Verlof = werkdagen (ma-vr) min feestdagen × uren per dag, nooit het weekend (`berekenVerlof`). Gewerkte uren komen op naam uit `registraties` (`zoekMedewerker`: ook alleen de voornaam).
- Bewuste keuzes: geen timer, geen Google Agenda-koppeling, geen onderhoudsherinneringen, geen materiaalplanning per dag.

## Huisstijl

- Bedrijfsnaam en kleuren: [src/lib/huisstijl.ts](src/lib/huisstijl.ts) én [src/app/globals.css](src/app/globals.css) (Tailwind: `merk-donker`, `merk-licht`, `merk-zacht`).
- Logo: `assets/logo-origineel.png`. Na vervangen: `node scripts/maak-iconen.mjs` maakt `public/logo.png`, `public/logo-breed.png` (zonder lege rand, voor de PDF's) en de app-iconen.
- Mobiel eerst: de app wordt vooral op de telefoon gebruikt (PWA). Grote knoppen, menubalk onderaan met Agenda, Klanten, Projecten, To do's en Meer.

## Techniek

- Next.js (App Router) + TypeScript + Tailwind, als PWA (`src/app/manifest.ts`, `public/sw.js`).
- Alleen gratis diensten die zakelijk gebruik toestaan; **geen Vercel** (Hobby is niet-commercieel). Niets inschakelen dat boven een gratis tegoed geld kan kosten.
- **Supabase** (project in de EU): inloggen met e-mail en wachtwoord, publieke aanmelding uit; accounts maakt de eigenaar zelf aan in het Supabase-dashboard. Gegevens in `.env.local` (niet in Git). Alleen de publishable key in de app, **nooit** de secret/service_role key.
- `src/proxy.ts` (Next 16: proxy = vroegere middleware) stuurt wie niet is ingelogd naar `/login`. Toch ook in elke Server Action / Route Handler zelf de gebruiker controleren, en Row Level Security aanzetten op elke tabel.
- **Cloudflare Workers** via OpenNext (`@opennextjs/cloudflare`). Cloudflare bouwt en publiceert automatisch vanaf GitHub (branch `main`); de Worker-naam in `wrangler.jsonc` moet gelijk zijn aan de projectnaam in Cloudflare. Niet vanaf Windows deployen.
- Op Cloudflare uit laten staan: `cacheComponents` / `partialPrefetching` en beeldoptimalisatie (`images.unoptimized`).
- Klantgegevens vallen onder de AVG: repository blijft privé. **Nooit klantgegevens in de repository** (ook niet in SQL-bestanden of testdata).
- Databasewijzigingen: als SQL-bestand in `supabase/migrations/` (genummerd). Uitvoeren in Supabase → SQL Editor, op volgorde. Elke tabel: Row Level Security aan, `revoke all ... from anon`. Rollen: tabel `profielen`, functie `public.is_eigenaar()`. Eigen instellingen in functies heten `app.…` (bijv. `app.hernummeren`).
- Starten: `npm run dev`, dan http://localhost:3000. Controleren: `npm run lint` en `npm run build`.

@AGENTS.md

## Back-ups

- Handmatig: Bedrijf → **Alles exporteren** (`src/app/export/route.ts`, zip met backup.json + CSV). Zet `bedrijf.laatste_backup_op`; de startpagina herinnert na 30 dagen.
- Automatisch: GitHub Actions `.github/workflows/backup.yml`, elke zondag: `pg_dump`, versleuteld met gpg (secret `BACKUP_WACHTWOORD`), als artifact 90 dagen bewaard. Verbinding via secret `SUPABASE_DB_URL` (Session pooler). Nooit onversleuteld of in de repository opslaan (AVG).
