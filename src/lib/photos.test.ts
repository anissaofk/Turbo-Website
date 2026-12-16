import { test } from "node:test";
import { strict as assert } from "node:assert";
import { photoFocus, photoSources, shouldCover, withFocus } from "./photos";

const AS24 = "https://prod.pictures.autoscout24.net/listing-images/abc_def.jpg";

test("AutoScout24 : déclinaisons WebP et JPEG bornées en largeur", () => {
  const s = photoSources(AS24, "card");
  assert.equal(s.src, `${AS24}/1200x3600.jpg`);
  assert.equal(s.webpSrcSet, `${AS24}/480x1440.webp 480w, ${AS24}/800x2400.webp 800w, ${AS24}/1200x3600.webp 1200w`);
  assert.match(s.srcSet!, /480x1440\.jpg 480w/);
});

test("autres hébergeurs : la photo telle quelle, sans srcset inventé", () => {
  const url = "https://dealercdn.adws.ca/1673/ADAD/1.jpeg";
  assert.deepEqual(photoSources(url, "stage"), { src: url });
});

test("le cadrage du vendeur ne change pas le fichier demandé", () => {
  const framed = withFocus(AS24, { x: 0.8, y: 0.25 });
  assert.equal(framed, `${AS24}#focus=0.800,0.250`);
  assert.equal(photoFocus(framed), "80% 25%");
  assert.equal(photoSources(framed, "thumb").src, `${AS24}/320x960.jpg`);
  assert.equal(withFocus(framed, null), AS24);
  assert.equal(photoFocus(AS24), undefined);
});

test("recadrage seulement si les proportions sont proches du cadre", () => {
  assert.equal(shouldCover(1.5, 1.6, 0.1), true); // 3:2 dans 16:10
  assert.equal(shouldCover(4 / 3, 1.6, 0.1), false); // 4:3 : photo entière
  assert.equal(shouldCover(0.75, 1.6, 0.1), false); // portrait
  assert.equal(shouldCover(undefined, 1.6, 0.1), false); // inconnue : jamais recadrée
});
