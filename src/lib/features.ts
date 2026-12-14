import type { Locale } from "@/i18n/dictionaries";

/**
 * Équipements d'une annonce : regroupés par catégorie, dédoublonnés et
 * renommés de façon uniforme. Ne fait que classer ce que le vendeur a
 * publié — aucun équipement n'est ajouté.
 */

export type FeatureCategory =
  | "comfort"
  | "tech"
  | "safety"
  | "assist"
  | "exterior"
  | "other";

export const FEATURE_CATEGORIES: FeatureCategory[] = [
  "comfort",
  "tech",
  "safety",
  "assist",
  "exterior",
  "other",
];

type Label = Record<Locale, string>;

interface Rule {
  key: string;
  category: FeatureCategory;
  /** Testé sur le libellé en minuscules, sans accents */
  match: RegExp;
  label: Label;
  /** Équipement recherché : affiché en premier */
  major?: boolean;
}

const L = (fr: string, en: string, es: string): Label => ({ fr, en, es });

/** L'ordre compte : la première règle qui correspond l'emporte. */
const RULES: Rule[] = [
  // ---- Confort ----
  { key: "heatedRearSeats", category: "comfort", match: /arriere chauff|chauffants? arriere/, label: L("Sièges arrière chauffants", "Heated rear seats", "Asientos traseros calefactables"), major: true },
  { key: "ventilatedSeats", category: "comfort", match: /sieges? .*ventile/, label: L("Sièges ventilés", "Ventilated seats", "Asientos ventilados"), major: true },
  { key: "heatedSeats", category: "comfort", match: /sieges?.*chauff|banc chauff/, label: L("Sièges chauffants", "Heated seats", "Asientos calefactables"), major: true },
  { key: "heatedWheel", category: "comfort", match: /volant chauff/, label: L("Volant chauffant", "Heated steering wheel", "Volante calefactable"), major: true },
  { key: "rearClimate", category: "comfort", match: /climatisation arriere/, label: L("Climatisation arrière", "Rear climate control", "Climatización trasera") },
  { key: "multiZone", category: "comfort", match: /deux zones|bi-zone|multi-zone/, label: L("Climatisation multizone", "Multi-zone climate control", "Climatización multizona") },
  { key: "autoClimate", category: "comfort", match: /climatisation automatique|controle automatique de la temperature|controle climatique/, label: L("Climatisation automatique", "Automatic climate control", "Climatización automática"), major: true },
  { key: "ac", category: "comfort", match: /^climatis/, label: L("Climatisation", "Air conditioning", "Aire acondicionado") },
  { key: "memorySeats", category: "comfort", match: /sieges? (a|avec) memoire|memoire siege/, label: L("Sièges à mémoire", "Memory seats", "Asientos con memoria") },
  { key: "powerSeats", category: "comfort", match: /sieges?.*electrique|sieges? .*reglage electrique/, label: L("Sièges à réglage électrique", "Power seats", "Asientos eléctricos"), major: true },
  { key: "panoramicRoof", category: "comfort", match: /panoramique/, label: L("Toit panoramique", "Panoramic roof", "Techo panorámico"), major: true },
  { key: "sunroof", category: "comfort", match: /toit ouvrant/, label: L("Toit ouvrant", "Sunroof", "Techo solar"), major: true },
  { key: "leatherSeats", category: "comfort", match: /sieges en cuir/, label: L("Sièges en cuir", "Leather seats", "Asientos de cuero") },
  { key: "clothSeats", category: "comfort", match: /sieges en (tissu|vinyle)/, label: L("Sièges en tissu", "Cloth seats", "Asientos de tela") },
  { key: "leatherWheel", category: "comfort", match: /volant en cuir/, label: L("Volant en cuir", "Leather steering wheel", "Volante de cuero") },
  { key: "lumbar", category: "comfort", match: /lombaire/, label: L("Support lombaire", "Lumbar support", "Soporte lumbar") },
  { key: "remoteStart", category: "comfort", match: /demarr.*distance/, label: L("Démarreur à distance", "Remote start", "Arranque remoto"), major: true },
  { key: "keyless", category: "comfort", match: /sans cle|cle intelligente/, label: L("Accès sans clé", "Keyless entry", "Acceso sin llave") },
  { key: "pushStart", category: "comfort", match: /bouton-poussoir|demarrage bouton/, label: L("Démarrage par bouton-poussoir", "Push-button start", "Arranque por botón") },
  { key: "powerLiftgate", category: "comfort", match: /hayon|coffre.*mains libres|ouverture a distance du coffre/, label: L("Hayon à commande électrique", "Power liftgate", "Portón eléctrico") },
  { key: "ambient", category: "comfort", match: /eclairage ambiant|eclairage d.ambiance/, label: L("Éclairage d'ambiance", "Ambient lighting", "Iluminación ambiental") },
  { key: "heatedWindshield", category: "comfort", match: /pare-brise chauffant|essuie-glace chauffante/, label: L("Pare-brise chauffant", "Heated windshield", "Parabrisas calefactable") },
  { key: "autoDimMirror", category: "comfort", match: /electrochromatique|attenuation automatique/, label: L("Rétroviseur à atténuation automatique", "Auto-dimming mirror", "Retrovisor antideslumbrante") },
  { key: "heatedMirrors", category: "comfort", match: /retroviseurs.*chauffants/, label: L("Rétroviseurs chauffants", "Heated mirrors", "Retrovisores calefactables") },

  // ---- Technologie et multimédia ----
  { key: "carplayAndroid", category: "tech", match: /car ?play.*android|android.*car ?play/, label: L("Apple CarPlay et Android Auto", "Apple CarPlay & Android Auto", "Apple CarPlay y Android Auto"), major: true },
  { key: "carplay", category: "tech", match: /car ?play/, label: L("Apple CarPlay", "Apple CarPlay", "Apple CarPlay"), major: true },
  { key: "androidAuto", category: "tech", match: /android auto/, label: L("Android Auto", "Android Auto", "Android Auto"), major: true },
  { key: "smartphone", category: "tech", match: /integration (smartphone|du telephone)/, label: L("Intégration du téléphone", "Smartphone integration", "Integración del teléfono") },
  { key: "navigation", category: "tech", match: /navigation|gps/, label: L("Système de navigation", "Navigation system", "Sistema de navegación"), major: true },
  { key: "hud", category: "tech", match: /tete haute/, label: L("Affichage tête haute", "Head-up display", "Pantalla de visualización frontal"), major: true },
  { key: "premiumAudio", category: "tech", match: /haut de gamme/, label: L("Système audio haut de gamme", "Premium audio", "Audio premium"), major: true },
  { key: "bluetooth", category: "tech", match: /bluetooth|^mains libres$/, label: L("Bluetooth", "Bluetooth", "Bluetooth"), major: true },
  { key: "wirelessCharging", category: "tech", match: /sans fil/, label: L("Recharge sans fil", "Wireless charging", "Carga inalámbrica") },
  { key: "touchscreen", category: "tech", match: /ecran tactile/, label: L("Écran tactile", "Touchscreen", "Pantalla táctil") },
  { key: "digitalCockpit", category: "tech", match: /cockpit numerique/, label: L("Instrumentation numérique", "Digital instrument cluster", "Cuadro digital") },
  { key: "connectivity", category: "tech", match: /wifi|4g lte|internet|camera connectee/, label: L("Connectivité Internet", "Internet connectivity", "Conectividad a Internet") },
  { key: "satRadio", category: "tech", match: /radio satellite/, label: L("Radio satellite", "Satellite radio", "Radio satelital") },
  { key: "usb", category: "tech", match: /usb/, label: L("Ports USB", "USB ports", "Puertos USB") },
  { key: "voice", category: "tech", match: /vocale|active par la voix/, label: L("Commande vocale", "Voice control", "Control por voz") },
  { key: "wheelControls", category: "tech", match: /commandes (audio )?au volant|volant multifonction/, label: L("Commandes au volant", "Steering wheel controls", "Mandos en el volante") },
  { key: "rearDvd", category: "tech", match: /dvd/, label: L("Divertissement arrière DVD", "Rear DVD entertainment", "Entretenimiento trasero DVD") },
  { key: "radio", category: "tech", match: /am\/fm|radio hd|rds|radio data/, label: L("Radio AM/FM", "AM/FM radio", "Radio AM/FM") },
  { key: "cd", category: "tech", match: /lecteur cd|^cd$|mp3/, label: L("Lecteur CD / MP3", "CD / MP3 player", "Reproductor CD / MP3") },
  { key: "aux", category: "tech", match: /auxiliaire/, label: L("Entrée auxiliaire", "Auxiliary input", "Entrada auxiliar") },
  { key: "tripComputer", category: "tech", match: /ordinateur de bord|affichage autonomie/, label: L("Ordinateur de bord", "Trip computer", "Ordenador de a bordo") },

  // ---- Sécurité ----
  { key: "blindSpot", category: "safety", match: /angles morts/, label: L("Surveillance des angles morts", "Blind-spot monitoring", "Monitor de punto ciego"), major: true },
  { key: "collision", category: "safety", match: /anti-collision|freinage d.urgence|alerte de distance/, label: L("Système anti-collision", "Collision avoidance", "Sistema anticolisión"), major: true },
  { key: "crossTraffic", category: "safety", match: /trafic transversal/, label: L("Alerte de trafic transversal", "Cross-traffic alert", "Alerta de tráfico cruzado") },
  { key: "brakeAssist", category: "safety", match: /assistance au freinage/, label: L("Assistance au freinage", "Brake assist", "Asistencia de frenado") },
  { key: "abs", category: "safety", match: /\babs\b|anti-?blocage/, label: L("Freins ABS", "ABS brakes", "Frenos ABS"), major: true },
  { key: "stability", category: "safety", match: /stabilite/, label: L("Contrôle de stabilité", "Stability control", "Control de estabilidad"), major: true },
  { key: "traction", category: "safety", match: /controle de traction/, label: L("Antipatinage", "Traction control", "Control de tracción") },
  { key: "airbags", category: "safety", match: /coussin|airbag/, label: L("Coussins gonflables", "Airbags", "Airbags"), major: true },
  { key: "tpms", category: "safety", match: /pression des pneus/, label: L("Surveillance de la pression des pneus", "Tire pressure monitoring", "Monitor de presión de neumáticos") },
  { key: "childLocks", category: "safety", match: /securite enfant/, label: L("Serrures de sécurité enfant", "Child safety locks", "Seguro para niños") },
  { key: "alarm", category: "safety", match: /alarme/, label: L("Système d'alarme", "Alarm system", "Sistema de alarma") },
  { key: "immobilizer", category: "safety", match: /anti-demarreur/, label: L("Antidémarreur", "Immobilizer", "Inmovilizador") },

  // ---- Assistance à la conduite ----
  { key: "adaptiveCruise", category: "assist", match: /regulateur de vitesse adaptatif/, label: L("Régulateur de vitesse adaptatif", "Adaptive cruise control", "Control de crucero adaptativo"), major: true },
  { key: "cruise", category: "assist", match: /regulateur de vitesse/, label: L("Régulateur de vitesse", "Cruise control", "Control de crucero") },
  { key: "laneKeep", category: "assist", match: /maintien (dans |de |au )?(la )?voie/, label: L("Aide au maintien dans la voie", "Lane-keeping assist", "Asistente de mantenimiento de carril"), major: true },
  { key: "laneDeparture", category: "assist", match: /sortie de voie|franchissement de ligne/, label: L("Alerte de sortie de voie", "Lane departure warning", "Alerta de salida de carril"), major: true },
  { key: "camera360", category: "assist", match: /360/, label: L("Caméra 360°", "360° camera", "Cámara 360°"), major: true },
  { key: "rearCamera", category: "assist", match: /camera de recul|camera du systeme d.aide au stationnement/, label: L("Caméra de recul", "Backup camera", "Cámara de reversa"), major: true },
  { key: "parkingSensors", category: "assist", match: /stationnement arriere|distance de stationnement|capteurs de stationnement/, label: L("Capteurs de stationnement", "Parking sensors", "Sensores de estacionamiento"), major: true },
  { key: "trailer", category: "assist", match: /remorque\b|camera remorque/, label: L("Assistance à la remorque", "Trailer assist", "Asistente de remolque") },
  { key: "hillHold", category: "assist", match: /maintien en cote/, label: L("Aide au démarrage en côte", "Hill start assist", "Asistente de arranque en pendiente") },
  { key: "epb", category: "assist", match: /frein de stationnement electronique/, label: L("Frein de stationnement électronique", "Electronic parking brake", "Freno de estacionamiento eléctrico") },
  { key: "autoHeadlights", category: "assist", match: /phares automatiques/, label: L("Phares automatiques", "Automatic headlights", "Faros automáticos") },
  { key: "rainSensor", category: "assist", match: /capteur de pluie/, label: L("Essuie-glaces à détection de pluie", "Rain-sensing wipers", "Limpiaparabrisas con sensor de lluvia") },
  { key: "startStop", category: "assist", match: /start-stop|demarrage et d.arret automatique/, label: L("Système arrêt-démarrage", "Start-stop system", "Sistema start-stop") },

  // ---- Extérieur et performance ----
  { key: "alloyWheels", category: "exterior", match: /jantes/, label: L("Jantes en alliage", "Alloy wheels", "Llantas de aleación"), major: true },
  { key: "steelWheels", category: "exterior", match: /roues en acier/, label: L("Roues en acier", "Steel wheels", "Ruedas de acero") },
  { key: "ledHeadlights", category: "exterior", match: /\bled\b/, label: L("Phares à DEL", "LED headlights", "Faros LED"), major: true },
  { key: "xenon", category: "exterior", match: /xenon/, label: L("Phares au xénon", "Xenon headlights", "Faros de xenón") },
  { key: "adaptiveHeadlights", category: "exterior", match: /phares adaptatifs|controle des phares/, label: L("Phares adaptatifs", "Adaptive headlights", "Faros adaptativos") },
  { key: "fogLights", category: "exterior", match: /antibrouillard/, label: L("Phares antibrouillard", "Fog lights", "Faros antiniebla") },
  { key: "drl", category: "exterior", match: /lumieres de jour/, label: L("Feux de jour", "Daytime running lights", "Luces diurnas") },
  { key: "sportSuspension", category: "exterior", match: /suspension sport/, label: L("Suspension sport", "Sport suspension", "Suspensión deportiva"), major: true },
  { key: "airSuspension", category: "exterior", match: /suspension pneumatique/, label: L("Suspension pneumatique", "Air suspension", "Suspensión neumática"), major: true },
  { key: "sportExhaust", category: "exterior", match: /echappement sport/, label: L("Échappement sport", "Sport exhaust", "Escape deportivo"), major: true },
  { key: "lsd", category: "exterior", match: /glissement limite/, label: L("Différentiel à glissement limité", "Limited-slip differential", "Diferencial autoblocante") },
  { key: "regen", category: "exterior", match: /freinage regeneratif/, label: L("Freinage régénératif", "Regenerative braking", "Frenado regenerativo") },
  { key: "perfTires", category: "exterior", match: /pneus haute performance|type de pneus/, label: L("Pneus haute performance", "Performance tires", "Neumáticos de alto rendimiento") },
  { key: "spoiler", category: "exterior", match: /aileron/, label: L("Aileron arrière", "Rear spoiler", "Alerón trasero") },
  { key: "roofRails", category: "exterior", match: /barres de toit|porte-bagages de toit/, label: L("Barres de toit", "Roof rails", "Barras de techo") },
  { key: "towHitch", category: "exterior", match: /crochets? (de )?remorquage/, label: L("Crochet de remorquage", "Tow hitch", "Enganche de remolque") },
  { key: "tintedWindows", category: "exterior", match: /vitres teintees/, label: L("Vitres teintées", "Tinted windows", "Vidrios polarizados") },
  { key: "runningBoards", category: "exterior", match: /marchepieds/, label: L("Marchepieds", "Running boards", "Estribos") },
];

/** Libellés qui répètent la fiche technique (transmission, rouage…) */
const SPEC_DUPLICATES =
  /^transmission|type de transmission|traction avant|^4rm$|transmission integrale|decapotable/;

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’`]/g, "'")
    .toLowerCase()
    .trim();
}

/** « Rétroviseurs Avec Clignotants » → « Rétroviseurs avec clignotants » */
function sentenceCase(s: string): string {
  const words = s.trim().split(/\s+/);
  return words
    .map((w, i) => {
      if (/^[A-Z0-9]{2,}$/.test(w) || /\d/.test(w)) return w; // sigles : ABS, USB, 12V
      const lower = w.toLocaleLowerCase("fr-CA");
      return i === 0
        ? lower.charAt(0).toLocaleUpperCase("fr-CA") + lower.slice(1)
        : lower;
    })
    .join(" ");
}

export interface FeatureItem {
  key: string;
  label: string;
  major: boolean;
}

export type FeatureGroups = { category: FeatureCategory; items: FeatureItem[] }[];

export function groupFeatures(features: string[], locale: Locale): FeatureGroups {
  const seen = new Set<string>();
  const byCategory = new Map<FeatureCategory, FeatureItem[]>();

  const push = (category: FeatureCategory, item: FeatureItem) => {
    if (seen.has(item.key)) return;
    seen.add(item.key);
    const list = byCategory.get(category) ?? [];
    list.push(item);
    byCategory.set(category, list);
  };

  for (const raw of features) {
    const n = normalize(raw);
    if (!n || SPEC_DUPLICATES.test(n)) continue;
    const rule = RULES.find((r) => r.match.test(n));
    if (rule) {
      push(rule.category, {
        key: rule.key,
        label: rule.label[locale],
        major: Boolean(rule.major),
      });
    } else {
      const label = sentenceCase(raw);
      push("other", { key: `raw:${normalize(label)}`, label, major: false });
    }
  }

  // Libellé générique inutile quand un équipement plus précis est présent
  const SUPERSEDED: [string, string[]][] = [
    ["carplay", ["carplayAndroid"]],
    ["androidAuto", ["carplayAndroid"]],
    ["ac", ["autoClimate", "multiZone", "rearClimate"]],
    ["cruise", ["adaptiveCruise"]],
  ];
  const drop = new Set(
    SUPERSEDED.filter(([, by]) => by.some((k) => seen.has(k))).map(([k]) => k),
  );
  for (const [category, items] of byCategory) {
    byCategory.set(category, items.filter((i) => !drop.has(i.key)));
  }

  return FEATURE_CATEGORIES.flatMap((category) => {
    const items = byCategory.get(category);
    if (!items?.length) return [];
    // Équipements recherchés d'abord, ordre des règles conservé ensuite
    const order = (i: FeatureItem) =>
      RULES.findIndex((r) => r.key === i.key) + (i.major ? 0 : 1000);
    return [{ category, items: [...items].sort((a, b) => order(a) - order(b)) }];
  });
}

/** Équipements proposés dans le formulaire de publication (les plus recherchés). */
export function listingFeatureOptions(locale: Locale) {
  return RULES.filter((r) => r.major).map((r) => ({
    key: r.key,
    category: r.category,
    label: r.label[locale],
  }));
}

/** Libellé d'un équipement enregistré par sa clé. */
export function featureLabel(key: string, locale: Locale) {
  return RULES.find((r) => r.key === key)?.label[locale] ?? key;
}
