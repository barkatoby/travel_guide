/** Namensnennung, wo berechnete Routen erscheinen. */
export function RouteAttribution() {
  return (
    <p className="text-xs text-muted-foreground">
      Routen:{" "}
      <a href="https://valhalla.openstreetmap.de" className="underline">
        Valhalla beim FOSSGIS
      </a>
      , Daten ©{" "}
      <a href="https://www.openstreetmap.org/copyright" className="underline">
        OpenStreetMap
      </a>
    </p>
  );
}
