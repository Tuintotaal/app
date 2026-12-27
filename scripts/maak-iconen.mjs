// Maakt de app-iconen en het weblogo uit het originele logo.
// Gebruik: node scripts/maak-iconen.mjs
import sharp from "sharp";

const bron = "assets/logo-origineel.png";
const wit = { r: 255, g: 255, b: 255, alpha: 1 };

// Logo voor op de pagina (transparante achtergrond)
await sharp(bron).resize(640, 640).png().toFile("public/logo.png");

// Logo zonder lege rand, voor bovenaan de offerte en factuur
await sharp(bron).trim().png().toFile("public/logo-breed.png");

// Iconen voor het beginscherm: logo op wit, met wat ruimte rondom
async function icoon(maat, uit, marge) {
  const binnen = Math.round(maat * (1 - 2 * marge));
  const logo = await sharp(bron).resize(binnen, binnen).png().toBuffer();
  await sharp({ create: { width: maat, height: maat, channels: 4, background: wit } })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toFile(uit);
}

await icoon(192, "public/icon-192.png", 0.04);
await icoon(512, "public/icon-512.png", 0.04);
// "maskable": Android knipt hier een cirkel of afgeronde vorm uit, dus meer marge
await icoon(512, "public/icon-maskable-512.png", 0.12);
// Icoon voor iPhone (beginscherm) en het tabblad in de browser
await icoon(180, "src/app/apple-icon.png", 0.06);
await icoon(64, "src/app/icon.png", 0.02);

console.log("Iconen gemaakt.");
