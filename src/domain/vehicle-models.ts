/** Fahrzeugmodelle mit Herstellerangaben und Richtwerte zum Reifendruck. */

export interface Source {
  label: string;
  url: string;
}

export interface VehicleModel {
  key: string;
  label: string;
  /** Werte, die bei der Auswahl in das Formular übernommen werden. */
  dimensions: {
    height_m: number;
    width_m: number;
    length_m: number;
  };
  /** Tankinhalt; gilt für jedes Fahrzeug dieses Modells. */
  tankL: number;
  specs: { title: string; rows: [string, string][] }[];
  source: Source;
  /** Straßendruck aus Drittquellen, nicht vom Hersteller bestätigt. */
  roadPressure: {
    tyreSizes: string[];
    frontBar: number;
    rearBar: number;
    sources: Source[];
  };
}

export const VEHICLE_MODELS: VehicleModel[] = [
  {
    key: "defender-110-d300",
    label: "Land Rover Defender 110 D300 (L663)",
    dimensions: { height_m: 1.97, width_m: 2.11, length_m: 5.02 },
    tankL: 89,
    specs: [
      {
        title: "Motor",
        rows: [
          ["Bauart", "Reihensechszylinder Diesel, Mild-Hybrid, 2.997 cm³"],
          ["Leistung", "221 kW (300 PS) bei 4.000/min"],
          ["Drehmoment", "650 Nm bei 1.500 bis 2.500/min"],
          ["Antrieb", "Automatik, Allrad"],
          ["0 bis 100 km/h", "7,0 s"],
          ["Höchstgeschwindigkeit", "191 km/h (209 km/h mit 22-Zoll-Felgen)"],
        ],
      },
      {
        title: "Abmessungen",
        rows: [
          ["Länge", "5.018 mm (4.758 mm ohne Reserverad)"],
          ["Breite", "2.008 mm, mit ausgeklappten Spiegeln 2.105 mm"],
          ["Höhe", "1.972 mm (Stahlfederung), 1.967 mm (Luftfederung)"],
          ["Wendekreis", "12,84 m"],
        ],
      },
      {
        title: "Gelände (Stahlfederung / Luftfederung)",
        rows: [
          ["Bodenfreiheit im Geländemodus", "226 mm / 290 mm"],
          ["Wattiefe", "850 mm / 900 mm"],
          ["Böschungswinkel vorn", "31,5° / 37,5°"],
          ["Rampenwinkel", "22,2° / 27,8°"],
          ["Böschungswinkel hinten", "37,5° / 40,0°"],
        ],
      },
      {
        title: "Gewichte und Lasten (5 Sitze / 5+2 Sitze)",
        rows: [
          ["Leergewicht (EU)", "2.436 kg / 2.506 kg"],
          ["Zulässiges Gesamtgewicht", "3.200 kg / 3.280 kg"],
          ["Zuladung", "bis 800 kg, je nach Ausstattung"],
          ["Anhängelast gebremst", "3.500 kg / 3.495 kg"],
          ["Anhängelast ungebremst", "750 kg"],
          ["Stützlast", "150 kg"],
          ["Zuggesamtgewicht", "6.700 kg / 6.780 kg"],
          ["Dachlast während der Fahrt", "100 kg"],
          [
            "Dachlast mit Expeditionsträger",
            "168 kg nur mit All-Terrain-Reifen",
          ],
          ["Dachlast im Stand", "300 kg"],
        ],
      },
      {
        title: "Tank und Verbrauch",
        rows: [
          ["Dieseltank", "89 l"],
          ["AdBlue", "20,7 l"],
          ["Verbrauch kombiniert (WLTP)", "8,4 bis 9,2 l/100 km"],
          ["CO₂ kombiniert (WLTP)", "221 bis 241 g/km"],
        ],
      },
    ],
    source: {
      label: "Datenblatt Land Rover Österreich (2023)",
      url: "https://www.landrover.at/content/dam/lrdx/pdfs/at/wltp/Land-Rover-Defender-TD-Insert-1L6632400000ATDE01P.pdf",
    },
    roadPressure: {
      tyreSizes: ["255/70 R18", "255/65 R19", "255/60 R20", "275/45 R22"],
      frontBar: 2.3,
      rearBar: 2.5,
      sources: [
        {
          label: "CarWiki",
          url: "https://carwiki.de/land-rover-defender-reifendruck-drehmoment/",
        },
        {
          label: "CarsGuide (20 und 22 Zoll)",
          url: "https://www.carsguide.com.au/land-rover/defender/tyre-pressure",
        },
      ],
    },
  },
];

export const vehicleModel = (key: string | null | undefined) =>
  VEHICLE_MODELS.find((model) => model.key === key) ?? null;

/** Reifen zur Auswahl; gespeichert wird die Bezeichnung. */
export const TYRES = ["Goodyear Wrangler 255/65 R19"];

/** Allgemeine Richtwerte für Reisefahrzeuge von etwa 2,5 bis 3 t. */
export const TERRAIN_PRESSURES: [terrain: string, bar: string][] = [
  ["Guter Schotter", "1,8 bis 2,0 bar"],
  ["Fels, grober Untergrund", "1,6 bis 1,8 bar"],
  ["Schlamm", "1,4 bis 1,6 bar"],
  ["Sand", "1,0 bis 1,3 bar"],
  ["Schnee und Eis", "kein Richtwert, siehe Community"],
];

/**
 * Einzelne Forenberichte zu AT-Reifen, aus psi gerundet. Bewusst getrennt
 * nach Forum, weil sie sich teils widersprechen.
 */
export const COMMUNITY_PRESSURES: [terrain: string, reports: string][] = [
  ["Asphalt", "Pickup-Forum: 2,2 bis 2,8 bar, teils 3,0 bar"],
  [
    "Schotter und Piste",
    "Pickup-Forum: 1,6 bis 2,0 bar. Defender-Forum (Wellblech): etwa 1,4 bar",
  ],
  [
    "Fels",
    "Defender-Forum: etwa 1,5 bar. Pickup-Forum: bei scharfem Gestein eher 3,0 bis 3,5 bar",
  ],
  ["Schlamm", "Defender-Forum: etwa 1,7 bar. Pickup-Forum: etwa 1,4 bar"],
  [
    "Sand",
    "Defender-Forum: etwa 1,2 bar, weicher Sand 1,0 bis 1,1 bar. Pickup-Forum: 1,4 bis 1,8 bar",
  ],
  ["Schnee", "Defender-Forum: 1,2 bis 1,5 bar. Pickup-Forum: etwa 1,4 bar"],
];

export const COMMUNITY_SOURCES: Source[] = [
  {
    label: "Land Rover Forums (Defender, englisch)",
    url: "https://landroverforums.com/forum/2020-defender-60/offroad-tyre-pressure-122166/",
  },
  {
    label: "Pickup-Forum (deutsch, 2016)",
    url: "https://www.pickuptrucks.de/forum/125-technik-und-anleitungen-allgemein/16036-absenkung-des-reifendrucks-luftdrucks-im-gelaende?start=10",
  },
];

export const TERRAIN_WARNINGS = [
  "Nie unter 1,0 bar, sonst kann der Reifen von der Felge springen.",
  "Unter 1,5 bar höchstens 40 bis 50 km/h und keine scharfen Lenkbewegungen.",
  "Schwer beladen nur wenig ablassen (höchstens Schotterwerte).",
  "Vor dem Asphalt wieder aufpumpen. Ohne Kompressor keinen Druck ablassen.",
];

export const TERRAIN_SOURCES: Source[] = [
  {
    label: "Overland Experience (Richtwerte)",
    url: "https://www.overland-experience.de/blog/reifendruck-im-gelande-tipps-richtwerte-typische-fehler-beim-offroad-fahren",
  },
  {
    label: "Offroad Weigler (Warnhinweise)",
    url: "https://offroad-weigler.de/ratgeber/reifendruck-gelaende/",
  },
];
