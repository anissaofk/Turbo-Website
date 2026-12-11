/**
 * Découpe une planche de 8 véhicules (2 rangées × 4, fond transparent,
 * étiquettes sous chaque véhicule) en 8 illustrations WebP 800 × 400 :
 * public/images/body-types/{suv,pickup,sedan,hatchback,sports,wagon,convertible,minivan}.webp
 *
 * Chaque véhicule est repéré par sa transparence (les étiquettes sont ignorées),
 * puis replacé à la même échelle et sur la même ligne de sol que les autres.
 *
 * Usage : node scripts/import-body-type-images.js chemin/vers/planche.png
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");

const EDGE =
  process.env.EDGE_PATH ||
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const OUT_DIR = path.join(__dirname, "..", "public", "images", "body-types");

/** Ordre de la planche, rangée par rangée */
const NAMES = [
  ["suv", "pickup", "sedan", "hatchback"],
  ["sports", "wagon", "convertible", "minivan"],
];

const src = process.argv[2];
if (!src || !fs.existsSync(src)) {
  console.error("Usage : node scripts/import-body-type-images.js planche.png");
  process.exit(1);
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), "turbo-sheet-"));
fs.copyFileSync(src, path.join(work, "sheet.png"));

const html = `<!doctype html><html><body><pre id="out"></pre><script>
const NAMES = ${JSON.stringify(NAMES)};
const OUT_W = 800, OUT_H = 400;
const GROUND = 372;          // ligne de sol commune (bas de l'ombre)
const MAX_W = 760, MAX_H = 330;

const img = new Image();
img.onload = () => {
  const W = img.width, H = img.height;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const a = ctx.getImageData(0, 0, W, H).data;
  const alpha = (x, y) => a[(y * W + x) * 4 + 3];

  // 1. Bandes horizontales : lignes contenant des pixels bien opaques
  const rowCount = [];
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (let x = 0; x < W; x++) if (alpha(x, y) > 60) n++;
    rowCount.push(n);
  }
  const bands = [];
  let start = -1;
  for (let y = 0; y <= H; y++) {
    const on = y < H && rowCount[y] > 0;
    if (on && start < 0) start = y;
    if (!on && start >= 0) { bands.push([start, y - 1]); start = -1; }
  }
  // Les véhicules sont les bandes les plus hautes ; les étiquettes, les plus basses
  const carBands = bands
    .filter(([y0, y1]) => y1 - y0 > 120)
    .sort((p, q) => p[0] - q[0]);
  if (carBands.length !== NAMES.length) {
    throw new Error("bandes de véhicules trouvées : " + carBands.length);
  }

  // 2. Dans chaque bande, colonnes occupées → un segment par véhicule
  const boxes = [];
  carBands.forEach(([y0, y1], row) => {
    const colCount = [];
    for (let x = 0; x < W; x++) {
      let n = 0;
      for (let y = y0; y <= y1; y++) if (alpha(x, y) > 60) n++;
      colCount.push(n);
    }
    const segs = [];
    let s = -1;
    for (let x = 0; x <= W; x++) {
      const on = x < W && colCount[x] > 2;
      if (on && s < 0) s = x;
      if (!on && s >= 0) { if (x - s > 150) segs.push([s, x - 1]); s = -1; }
    }
    if (segs.length !== NAMES[row].length) {
      throw new Error("rangée " + row + " : " + segs.length + " véhicules trouvés");
    }
    segs.forEach(([x0, x1], i) => {
      // Boîte englobante fine (ombre comprise) dans ce segment
      let minX = W, maxX = 0, minY = H, maxY = 0;
      const pad = 12;
      for (let y = Math.max(0, y0 - pad); y <= Math.min(H - 1, y1 + pad); y++)
        for (let x = Math.max(0, x0 - pad); x <= Math.min(W - 1, x1 + pad); x++)
          if (alpha(x, y) > 6) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
      boxes.push({ name: NAMES[row][i], x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 });
    });
  });

  // 3. Nettoyage : les résidus du détourage sont des voiles presque
  //    transparents ; on les efface partout sauf dans la bande de l'ombre au sol.
  const pixels = ctx.getImageData(0, 0, W, H);
  const px = pixels.data;
  for (const bx of boxes) {
    const shadowTop = bx.y + bx.h * 0.86;
    for (let y = bx.y; y < bx.y + bx.h; y++) {
      if (y >= shadowTop) continue;
      for (let x = bx.x; x < bx.x + bx.w; x++) {
        const i = (y * W + x) * 4 + 3;
        if (px[i] < 70) px[i] = 0;
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);

  // 4. Échelle commune : le plus grand véhicule tient dans MAX_W × MAX_H
  const scale = Math.min(
    MAX_W / Math.max(...boxes.map((b) => b.w)),
    MAX_H / Math.max(...boxes.map((b) => b.h)),
  );

  const out = { scale, boxes: boxes.map(({ name, w, h }) => ({ name, w, h })), images: {} };
  for (const b of boxes) {
    const o = document.createElement("canvas");
    o.width = OUT_W; o.height = OUT_H;
    const ox = o.getContext("2d");
    ox.imageSmoothingQuality = "high";
    const dw = Math.round(b.w * scale), dh = Math.round(b.h * scale);
    ox.drawImage(c, b.x, b.y, b.w, b.h, Math.round((OUT_W - dw) / 2), GROUND - dh, dw, dh);
    out.images[b.name] = o.toDataURL("image/webp", 0.86);
  }
  document.getElementById("out").textContent = JSON.stringify(out);
};
img.onerror = () => { document.getElementById("out").textContent = '{"error":"image illisible"}'; };
img.src = "sheet.png";
</script></body></html>`;

const htmlPath = path.join(work, "cut.html");
fs.writeFileSync(htmlPath, html);

execFile(
  EDGE,
  [
    "--headless=new",
    "--disable-gpu",
    "--allow-file-access-from-files",
    `--user-data-dir=${path.join(os.tmpdir(), "turbo-sheet-edge")}`,
    "--virtual-time-budget=10000",
    "--dump-dom",
    `file:///${htmlPath.replace(/\\/g, "/")}`,
  ],
  { maxBuffer: 64 * 1024 * 1024, timeout: 120_000 },
  (err, stdout) => {
    const json = (stdout.match(/<pre id="out">([\s\S]*?)<\/pre>/) || [])[1];
    if (!json) {
      console.error("rendu vide", err ? err.message : "");
      process.exit(1);
    }
    const result = JSON.parse(json.replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
    if (result.error || !result.images) {
      console.error(result.error || "échec du découpage", stdout.slice(0, 300));
      process.exit(1);
    }
    fs.mkdirSync(OUT_DIR, { recursive: true });
    console.log(`échelle commune : ${result.scale.toFixed(3)}`);
    for (const [name, dataUrl] of Object.entries(result.images)) {
      if (!dataUrl.startsWith("data:image/webp")) throw new Error(`${name} : pas de WebP`);
      const buf = Buffer.from(dataUrl.split(",")[1], "base64");
      fs.writeFileSync(path.join(OUT_DIR, `${name}.webp`), buf);
      const box = result.boxes.find((b) => b.name === name);
      console.log(`${name}.webp — ${(buf.length / 1024).toFixed(1)} Ko (source ${box.w}×${box.h})`);
    }
  },
);
