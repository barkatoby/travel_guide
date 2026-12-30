/** Namensnennung, wo berechnete Routen erscheinen. */
export function RouteAttribution({ scenic = false }) {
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
      {scenic && (
        <>
          . Bewertung schöner Routen mit{" "}
          <a href="https://openfreemap.org" className="underline">
            OpenFreeMap
          </a>{" "}
          (© OpenMapTiles),{" "}
          <a href="https://www.geoapify.com/" className="underline">
            Powered by Geoapify
          </a>
        </>
      )}
    </p>
  );
}
