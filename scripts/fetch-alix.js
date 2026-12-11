/**
 * Récupère l'inventaire d'occasion d'Alix Toyota (alixtoyota.com/occasion)
 * en chargeant les pages publiques de recherche dans Edge sans fenêtre,
 * puis écrit scripts/alix-inventory.json.
 *
 * Le site charge 36 annonces à la fois (la suite arrive au défilement) :
 * on combine la page principale et les pages par type, puis on dédoublonne.
 * Les pages de détail (/occasion/…-id….html) donnent toutes les photos et les
 * équipements. Le robots.txt du site interdit /used/detail.html et /json/* :
 * on ne les lit pas.
 *
 * Usage : node scripts/fetch-alix.js
 * Ensuite : node scripts/import-alix.js
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");

const EDGE =
  process.env.EDGE_PATH ||
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const SITE = "https://www.alixtoyota.com";
const PROFILE = path.join(os.tmpdir(), "turbo-alix-edge");
const OUT = path.join(__dirname, "alix-inventory.json");

const LIST_PAGES = [
  "/occasion/recherche.html",
  "/occasion/type/Autos.html",
  "/occasion/type/VUS.html",
  "/occasion/type/Mini_fourgonnettes.html",
  "/occasion/type/Camions.html",
  "/occasion/type/Electrique.html",
  "/occasion/type/Hybride.html",
  "/occasion/type/PHEV.html",
  "/occasion/moins-de-20000.html",
  "/occasion/certifies.html",
];

function render(url, slot = 0) {
  return new Promise((resolve, reject) => {
    execFile(
      EDGE,
      [
        "--headless=new",
        "--disable-gpu",
        `--user-data-dir=${PROFILE}-${slot}`,
        "--virtual-time-budget=20000",
        "--dump-dom",
        url,
      ],
      { maxBuffer: 64 * 1024 * 1024, timeout: 120_000 },
      (err, stdout) => (err && !stdout ? reject(err) : resolve(stdout)),
    );
  });
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const num = (s) => (s ? Number(String(s).replace(/[^\d]/g, "")) || 0 : 0);

function parseCards(html) {
  const cards = [];
  const parts = html.split('<li class="carBoxWrapper"').slice(1);
  for (const part of parts) {
    const attr = (name) => (part.match(new RegExp(`${name}="([^"]*)"`)) || [])[1];
    const id = attr("data-carid");
    if (!id) continue;

    const text = decode(
      part
        .replace(/<script[\s\S]*?<\/script>/g, "")
        .replace(/<[^>]+>/g, " "),
    );
    const field = (label) => {
      const m = text.match(
        new RegExp(`${label}\\s*:\\s*(.+?)(?=\\s+(?:# de stock|Moteur|Cylindres|Transmission|Motricité|Carburant|Catégorie|Couleur extérieure|Couleur intérieure|Portes|Promotions|Stock)\\s*:|$)`),
      );
      return m ? m[1].trim() : "";
    };

    const make = decode(attr("data-make") || "");
    const model = decode(attr("data-model") || "");
    const year = Number(attr("data-year"));

    // « Toyota Yaris 2015 LE à Montréal à proximité de Laval 7 489 était 8 989 218,110 KM »
    const head = text.match(
      new RegExp(
        `${year}\\s+(.*?)\\s*à Montréal[^\\d]*?([\\d\\s]+?)(?:\\s+était\\s+([\\d\\s]+?))?\\s+([\\d,]+)\\s*KM`,
      ),
    );
    const trim = head ? head[1].trim() : "";
    const price = head ? num(head[2]) : 0;
    const wasPrice = head && head[3] ? num(head[3]) : null;
    const km = head ? num(head[4]) : 0;

    // Photos : …/1538/<id>/<n>/<Make-Model-Year>.jpg, n = 1..total
    const first = (part.match(
      /https:\/\/imagescdn\.d2cmedia\.ca\/[^"]+?\/\d+\/\d+\/1\/[^"]+?\.jpg/,
    ) || [])[0];
    // Nombre de photos : attribut du carrousel (posé par le JS du site) ou
    // compteur « 1 / 6 », sinon le plus grand numéro d'image présent.
    const shown = [...part.matchAll(/\/\d+\/\d+\/(\d+)\/[^/"]+\.jpg/g)].map((m) => Number(m[1]));
    const total = Math.min(
      30,
      Number(attr("data-cs-total")) ||
        Number((text.match(/1 \/ (\d+)/) || [])[1]) ||
        Math.max(first ? 1 : 0, ...shown),
    );
    const photos = first
      ? Array.from({ length: total }, (_, i) =>
          first.replace(/\/1\/([^/]+\.jpg)$/, `/${i + 1}/$1`),
        )
      : [];

    const href = (part.match(/href="(\/occasion\/[^"]*-id\d+\.html)"/) || [])[1];

    cards.push({
      id,
      url: href ? SITE + href : `${SITE}/occasion/recherche.html`,
      year,
      make,
      model,
      trim,
      price,
      wasPrice,
      km,
      stock: attr("data-nostock") || "",
      vin: attr("data-vin") || "",
      engine: field("Moteur"),
      cylinders: field("Cylindres"),
      transmission: field("Transmission"),
      drivetrain: field("Motricité"),
      fuel: field("Carburant"),
      category: field("Catégorie"),
      extColor: field("Couleur extérieure"),
      doors: Number(field("Portes")) || null,
      certified: /certifi/i.test(text),
      photos,
    });
  }
  return cards;
}

function parseDetail(html, v) {
  // Photos : …/<id>/<n>/… → le plus grand n présent
  const nums = [
    ...html.matchAll(new RegExp(`/${v.id}/(\\d+)/[^/"]+\\.jpg`, "g")),
  ].map((m) => Number(m[1]));
  const maxPhoto = Math.min(30, Math.max(v.photos.length, ...nums));
  const first = v.photos[0];
  const photos = first
    ? Array.from({ length: maxPhoto }, (_, i) =>
        first.replace(/\/\d+\/([^/]+\.jpg)$/, `/${i + 1}/$1`),
      )
    : v.photos;

  // Équipements : seules les options visibles (les autres ont display:none)
  const features = [];
  for (const m of html.matchAll(
    /<li cat="[^"]*" optionid="\d+" class="divListItem2" style="([^"]*)"><span>([^<]+)<\/span>/g,
  )) {
    if (!/display:\s*none/.test(m[1])) features.push(decode(m[2]));
  }
  return { photos, features: [...new Set(features)] };
}

/** `--retry` : relit seulement les pages de détail manquées au dernier passage. */
async function retryMissing() {
  const vehicles = JSON.parse(fs.readFileSync(OUT, "utf8"));
  const todo = vehicles.filter((v) => !(v.features || []).length);
  console.log(`${todo.length} pages de détail à relire`);
  for (const v of todo) {
    try {
      Object.assign(v, parseDetail(await render(v.url, 1), v));
      console.log(`${v.year} ${v.make} ${v.model} — ${v.photos.length} photos — ${v.features.length} équipements`);
    } catch (err) {
      console.error("échec", v.url, err.message);
    }
  }
  fs.writeFileSync(OUT, JSON.stringify(vehicles, null, 2), "utf8");
}

(async () => {
  if (process.argv.includes("--retry")) return retryMissing();
  const byId = new Map();
  let announced = 0;
  for (const page of LIST_PAGES) {
    const html = await render(SITE + page);
    const cards = parseCards(html);
    const before = byId.size;
    for (const c of cards) if (!byId.has(c.id)) byId.set(c.id, c);
    const stock = Number(
      (decode(html.replace(/<[^>]+>/g, " ")).match(/En inventaire\s+(\d+)/) || [])[1] || 0,
    );
    if (page === LIST_PAGES[0]) announced = stock;
    console.log(
      `${page}: ${cards.length} fiches (+${byId.size - before}) — cumul ${byId.size}${announced ? ` / ${announced}` : ""}`,
    );
  }

  // Pages de détail : photos complètes + équipements cochés par le concessionnaire
  const vehicles = [...byId.values()];
  let next = 0;
  await Promise.all(
    Array.from({ length: 3 }, async (_, slot) => {
      while (next < vehicles.length) {
        const i = next++;
        const v = vehicles[i];
        if (!/-id\d+\.html$/.test(v.url)) continue;
        try {
          const html = await render(v.url, slot + 1);
          Object.assign(v, parseDetail(html, v));
          console.log(
            `${i + 1}/${vehicles.length} ${v.year} ${v.make} ${v.model} — ${v.photos.length} photos — ${v.features.length} équipements`,
          );
        } catch (err) {
          console.error("échec", v.url, err.message);
        }
      }
    }),
  );

  fs.writeFileSync(OUT, JSON.stringify(vehicles, null, 2), "utf8");
  console.log(`écrit ${vehicles.length} véhicules dans ${OUT}`);
})();
