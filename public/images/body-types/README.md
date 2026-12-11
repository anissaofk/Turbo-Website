# Illustrations « Parcourir par catégorie »

Déposer ici huit fichiers, avec exactement ces noms :

| Fichier | Catégorie |
|---|---|
| `suv.webp` | VUS : carrosserie surélevée, 5 portes, garde au sol élevée |
| `pickup.webp` | Pick-up : pleine grandeur, double cabine 4 portes, benne ouverte |
| `sedan.webp` | Berline : 4 portes, coffre arrière distinct |
| `hatchback.webp` | Compacte : hatchback court, 5 portes |
| `sports.webp` | Sportive : coupé 2 portes, bas et large |
| `wagon.webp` | Familiale : break allongé, 5 portes |
| `convertible.webp` | Cabriolet : 2 portes, toit entièrement ouvert |
| `minivan.webp` | Minifourgonnette : volumineuse, portes arrière coulissantes |

Les fichiers actuels sont découpés depuis la planche
`scripts/assets/body-types-sheet.png` (2 rangées × 4 véhicules, fond
transparent) :

```
node scripts/import-body-type-images.js scripts/assets/body-types-sheet.png
```

Pour changer une illustration, refaire la planche dans le même ordre (VUS,
pick-up, berline, compacte / sportive, familiale, cabriolet, minifourgonnette)
ou déposer directement un fichier WebP du même nom.

## Format

- WebP avec **fond transparent**, 800 × 400 px, moins de 100 Ko.
- Vue latérale stricte à 90°, **véhicule orienté vers la gauche**.
- Gris argent métallisé uniforme, éclairage studio, ombre douce au sol.
- Même échelle et même ligne de sol pour les huit images (le véhicule occupe
  environ 85 % de la largeur, roues alignées sur la même hauteur).
- Aucun logo, emblème, plaque ou nom de constructeur ; design original qui ne
  reproduit pas un modèle commercial identifiable.
- Images dont tu détiens les droits d'usage commercial (création maison,
  générateur dont la licence le permet, ou banque d'images sous licence).
  Ne pas récupérer d'images sur les sites des constructeurs.

## Consigne pour un générateur d'images

À répéter pour chaque catégorie en changeant la description du véhicule :

> Semi-realistic 3D studio render of an original, unbranded [VEHICLE
> DESCRIPTION], strict 90-degree side profile, facing left, uniform metallic
> silver-grey paint, soft even studio lighting, subtle natural contact shadow
> under the wheels, detailed alloy wheels and tinted glass, no logos, no
> badges, no license plate, not resembling any real production model,
> isolated on a transparent background, centered, wide 2:1 framing.

## Conversion en WebP transparent

Depuis un PNG transparent, par exemple avec l'outil `cwebp` de Google :

```
cwebp -q 82 -alpha_q 90 -resize 800 400 suv.png -o suv.webp
```
