"use client";

import { SerwistProvider } from "@serwist/turbopack/react";

export function ServiceWorker({ children }: { children: React.ReactNode }) {
  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      disable={process.env.NODE_ENV === "development"}
      // Seiten werden nicht einzeln gespeichert, /offline deckt alle ab.
      cacheOnNavigation={false}
      // Ein Neuladen beim Verbinden würde offene Formulare verwerfen.
      reloadOnOnline={false}
    >
      {children}
    </SerwistProvider>
  );
}
