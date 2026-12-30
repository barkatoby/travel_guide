import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Newsreader } from "next/font/google";
import { SessionProvider } from "@/features/auth/session";
import { ErrorLog } from "./error-log";
import { ServiceWorker } from "./service-worker";
import "./globals.css";

const sans = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin", "latin-ext"],
});

const display = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: {
    default: "Personal Travel Dashboard",
    template: "%s · Personal Travel Dashboard",
  },
  description: "Reisen planen, gemeinsam organisieren und unterwegs nutzen.",
  // Private Anwendung: nicht von Suchmaschinen erfassen lassen.
  robots: { index: false, follow: false },
  referrer: "same-origin",
  appleWebApp: { capable: true, title: "Reisen" },
  icons: { apple: "/icons/icon-180.png" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#f4f6f5",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      className={`${sans.variable} ${display.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ErrorLog />
        <ServiceWorker>
          <SessionProvider>{children}</SessionProvider>
        </ServiceWorker>
      </body>
    </html>
  );
}
