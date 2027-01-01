/** Auswahllisten der Reisemodule (Lastenheft, Abschnitte 3.6 und 3.7). */

export const ACTIVITY_KINDS = {
  hiking: "Wandern",
  mountaineering: "Bergsteigen",
  kayak: "Kajak",
  rafting: "Rafting",
  canyoning: "Canyoning",
  riding: "Reiten",
  whale_watching: "Whale Watching",
  cycling: "Radfahren",
  fishing: "Angeln",
  sightseeing: "Sightseeing",
  nature: "Naturbeobachtung",
  other: "Sonstiges",
} as const;

export const BOOKING_KINDS = {
  accommodation: "Unterkunft",
  ferry: "Fähre",
  flight: "Flug",
  rail: "Bahn",
  rental: "Mietfahrzeug",
  activity: "Aktivität",
  other: "Sonstiges",
} as const;

export const BOOKING_STATUS = {
  planned: "Geplant",
  requested: "Angefragt",
  confirmed: "Bestätigt",
  cancelled: "Storniert",
} as const;

export const STAY_KINDS = {
  campsite: "Campingplatz",
  motorhome: "Wohnmobilstellplatz",
  nature_camping: "Naturcamping",
  hut: "Hütte",
  hotel: "Hotel",
  apartment: "Ferienwohnung",
  wild: "Freistehplatz",
} as const;

export const AMENITIES = {
  power: "Strom",
  water: "Wasser",
  sanitary: "Sanitäranlagen",
  disposal: "Entsorgung",
  wifi: "WLAN",
} as const;
export type Amenity = keyof typeof AMENITIES;
/** Nicht genannt heißt unbekannt, nicht „nein“. */
export type Amenities = Partial<Record<Amenity, boolean>>;

export const label = (list: Record<string, string>, key: string) =>
  list[key] ?? key;
