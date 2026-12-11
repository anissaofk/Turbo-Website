/**
 * Récupère l'inventaire d'occasion de Courtier Auto Laval (autolaval.com)
 * en chargeant les pages publiques dans Edge sans fenêtre (le site rend
 * l'inventaire en JavaScript), puis écrit scripts/autolaval-inventory.json.
 *
 * Usage : node scripts/fetch-autolaval.js
 * Ensuite : node scripts/import-autolaval.js
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");

const EDGE =
  process.env.EDGE_PATH ||
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const BASE = "https://www.autolaval.com/fr/vehicles/";
const LIST_QUERY = "sc=used&in_transit=true&in_stock=true&on_order=true";
const PROFILE = path.join(os.tmpdir(), "turbo-autolaval-edge");
const OUT = path.join(__dirname, "autolaval-inventory.json");
const CONCURRENCY = 3;

function render(url, slot = 0) {
  return new Promise((resolve, reject) => {
    execFile(
      EDGE,
      [
        "--headless=new",
        "--disable-gpu",
        `--user-data-dir=${PROFILE}-${slot}`,
        "--virtual-time-budget=15000",
        "--dump-dom",
        url,
      ],
      { maxBuffer: 64 * 1024 * 1024, timeout: 90_000 },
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
    .trim();

function textLines(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "\n")
    .split("\n")
    .map((s) => decode(s))
    .filter(Boolean);
}

function listingUrls(html) {
  const urls = new Set();
  for (const m of html.matchAll(
    /href="(https:\/\/www\.autolaval\.com\/fr\/vehicles\/\d{4}\/[^"?]+\/)/g,
  )) {
    urls.add(m[1]);
  }
  return [...urls];
}

function parseVdp(html, url) {
  const hidden = {};
  for (const m of html.matchAll(/name="(vdp-[a-z0-9-]+)" value="([^"]*)"/g)) {
    if (m[2] && !hidden[m[1]]) hidden[m[1]] = decode(m[2]);
  }

  const lines = textLines(html);

  // « À propos de ce véhicule » : paires libellé / valeur
  const specs = {};
  const about = lines.indexOf("À propos de ce véhicule");
  const equip = lines.indexOf("Équipement de série");
  if (about >= 0) {
    const block = lines.slice(about + 1, equip > about ? equip : about + 40);
    for (let i = 0; i + 1 < block.length; i += 2) {
      if (!(block[i] in specs)) specs[block[i]] = block[i + 1];
    }
  }

  // Équipements : entre « Fonctionnalités » et la note « *L'équipement… »
  const features = [];
  const feat = lines.indexOf("Fonctionnalités", equip);
  if (feat >= 0) {
    for (const l of lines.slice(feat + 1)) {
      if (
        l.startsWith("*") ||
        /^(Prix|Vérifier|Véhicules recommandés|Joignez-nous|Description|Options)/.test(l)
      ) {
        break;
      }
      features.push(l);
      if (features.length >= 80) break;
    }
  }

  // Titre complet (avec version) : ligne « 2016 Audi A8 … » après le fil d'Ariane
  const vehicle = hidden["vdp-vehicle"] || "";
  const titleIdx = lines.findIndex(
    (l, i) => i > 0 && l.startsWith(vehicle) && lines[i + 1]?.startsWith("# de stock"),
  );
  const title = titleIdx >= 0 ? lines[titleIdx] : vehicle;

  // Photos du véhicule (identifiant AutoScout24 propre à l'annonce)
  const as24 = hidden["vdp-as24-vehicle-id"];
  const photos = as24
    ? [
        ...new Set(
          [
            ...html.matchAll(
              /https:\/\/prod\.pictures\.autoscout24\.net\/listing-images\/[^"\s)]+/g,
            ),
          ]
            .map((m) => m[0].replace(/\/\d+x\d+\.webp$/, ""))
            .filter((u) => u.includes(`/listing-images/${as24}_`)),
        ),
      ]
    : [];

  const priceRaw = (hidden["vdp-price"] || "").replace(/[^\d]/g, "");

  return {
    url,
    adid: hidden["vdp-adid"] || url.split("/").filter(Boolean).pop(),
    title,
    year: Number(hidden["vdp-year"]),
    make: hidden["vdp-make"],
    model: hidden["vdp-model"],
    trim: hidden["vdp-trim"] || "",
    body: hidden["vdp-bodystyle"] || specs["Type de carrosserie"] || "",
    price: priceRaw ? Number(priceRaw) : 0,
    msrp: Number(hidden["vdp-msrp"] || 0) || null,
    km: Number(hidden["vdp-odometer"] || specs["Kilomètres"]?.replace(/\D/g, "") || 0),
    transmission: hidden["vdp-transmission"] || specs.Transmission || "",
    drivetrain: hidden["vdp-drivetrain"] || specs["Motricité"] || "",
    fuel: specs["Type de carburant"] || "",
    doors: Number(hidden["vdp-doors"] || specs["Portières"] || 0) || null,
    seats: Number(specs["# de passagers"] || 0) || null,
    extColor: hidden["vdp-exteriorcolor"] || specs["Couleur extérieure"] || "",
    engine: specs["Moteur"] || "",
    stock: hidden["vdp-stock"] || "",
    vin: hidden["vdp-vin"] || "",
    photos,
    features,
  };
}

async function pool(items, worker) {
  const results = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async (_, slot) => {
      while (next < items.length) {
        const i = next++;
        try {
          results[i] = await worker(items[i], i, slot);
        } catch (err) {
          console.error("échec", items[i], err.message);
        }
      }
    }),
  );
  return results.filter(Boolean);
}

(async () => {
  // 1. Pages de résultats (15 annonces par page)
  const urls = new Set();
  for (let pg = 1; pg <= 10; pg++) {
    const html = await render(`${BASE}?${LIST_QUERY}${pg > 1 ? `&pg=${pg}` : ""}`);
    const found = listingUrls(html);
    const before = urls.size;
    found.forEach((u) => urls.add(u));
    const total = Number((html.match(/(\d+) résultats/) || [])[1] || 0);
    console.log(`page ${pg}: ${found.length} liens (total annoncé ${total})`);
    if (urls.size === before || (total && urls.size >= total)) break;
  }

  // Les fiches « Véhicules recommandés » peuvent pointer hors de l'occasion :
  // on garde tout ce qui est listé, la page de détail confirme l'état.
  console.log(`${urls.size} pages de détail à lire`);

  // 2. Pages de détail
  const vehicles = await pool([...urls], async (url, i, slot) => {
    const html = await render(`${url}?sale_class=d`, slot + 1);
    const v = parseVdp(html, url);
    console.log(
      `${i + 1}/${urls.size} ${v.year} ${v.make} ${v.model} — ${v.price} $ — ${v.photos.length} photos — ${v.features.length} équipements`,
    );
    return v;
  });

  fs.writeFileSync(OUT, JSON.stringify(vehicles, null, 2), "utf8");
  console.log(`écrit ${vehicles.length} véhicules dans ${OUT}`);
})();
